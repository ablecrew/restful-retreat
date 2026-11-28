package com.restfulretreat.api.media.service;

import com.restfulretreat.api.media.dto.ImageResponse;
import com.restfulretreat.api.media.dto.UpdateImageRequest;
import com.restfulretreat.api.media.entity.PropertyImage;
import com.restfulretreat.api.media.repository.PropertyImageRepository;
import com.restfulretreat.api.properties.repository.PropertyRepository;
import com.restfulretreat.api.rooms.repository.RoomRepository;
import com.restfulretreat.api.users.repository.AppUserRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.client.RestClient;
import org.springframework.web.util.UriUtils;

import java.nio.charset.StandardCharsets;
import java.io.IOException;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

@Service
@Transactional(readOnly = true)
public class PropertyImageService {
    private static final long MAX_FILE_SIZE = 10L * 1024 * 1024;
    private final PropertyImageRepository imageRepository;
    private final PropertyRepository propertyRepository;
    private final RoomRepository roomRepository;
    private final AppUserRepository appUserRepository;
    private final RestClient storageClient = RestClient.create();
    private final String supabaseUrl;
    private final String serviceRoleKey;
    private final String bucket;

    public PropertyImageService(
            PropertyImageRepository imageRepository,
            PropertyRepository propertyRepository,
            RoomRepository roomRepository,
            AppUserRepository appUserRepository,
            @Value("${app.storage.supabase-url:}") String supabaseUrl,
            @Value("${app.storage.service-role-key:}") String serviceRoleKey,
            @Value("${app.storage.bucket:property-images}") String bucket
    ) {
        this.imageRepository = imageRepository;
        this.propertyRepository = propertyRepository;
        this.roomRepository = roomRepository;
        this.appUserRepository = appUserRepository;
        this.supabaseUrl = supabaseUrl == null ? "" : supabaseUrl.replaceAll("/+$", "");
        this.serviceRoleKey = serviceRoleKey == null ? "" : serviceRoleKey;
        this.bucket = bucket;
    }

    public List<ImageResponse> propertyImages(UUID propertyId, String email) {
        requireOwner(propertyId, email);
        return imageRepository.findByPropertyIdAndRoomIdIsNullOrderBySortOrderAscCreatedAtAsc(propertyId)
                .stream().map(ImageResponse::from).toList();
    }

    public List<ImageResponse> roomImages(UUID propertyId, UUID roomId, String email) {
        requireOwner(propertyId, email);
        if (roomRepository.findByIdAndPropertyId(roomId, propertyId).isEmpty()) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Room not found");
        return imageRepository.findByPropertyIdAndRoomIdOrderBySortOrderAscCreatedAtAsc(propertyId, roomId)
                .stream().map(ImageResponse::from).toList();
    }

    @Transactional
    public ImageResponse uploadPropertyImage(UUID propertyId, String email, MultipartFile file, String altText) {
        requireOwner(propertyId, email);
        return upload(propertyId, null, file, altText);
    }

    @Transactional
    public ImageResponse uploadRoomImage(UUID propertyId, UUID roomId, String email, MultipartFile file, String altText) {
        requireOwner(propertyId, email);
        if (roomRepository.findByIdAndPropertyId(roomId, propertyId).isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Room not found");
        }
        return upload(propertyId, roomId, file, altText);
    }

    @Transactional
    public ImageResponse updatePropertyImage(UUID propertyId, UUID imageId, String email, UpdateImageRequest request) {
        requireOwner(propertyId, email);
        PropertyImage image = imageRepository.findByIdAndPropertyId(imageId, propertyId)
                .filter(item -> item.getRoomId() == null)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Image not found"));
        return update(image, request, propertyId, null);
    }

    @Transactional
    public ImageResponse updateRoomImage(UUID propertyId, UUID roomId, UUID imageId, String email, UpdateImageRequest request) {
        requireOwner(propertyId, email);
        if (roomRepository.findByIdAndPropertyId(roomId, propertyId).isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Room not found");
        }
        PropertyImage image = imageRepository.findByIdAndPropertyIdAndRoomId(imageId, propertyId, roomId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Image not found"));
        return update(image, request, propertyId, roomId);
    }

    @Transactional
    public void deletePropertyImage(UUID propertyId, UUID imageId, String email) {
        requireOwner(propertyId, email);
        PropertyImage image = imageRepository.findByIdAndPropertyId(imageId, propertyId)
                .filter(item -> item.getRoomId() == null)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Image not found"));
        delete(image);
    }

    @Transactional
    public void deleteRoomImage(UUID propertyId, UUID roomId, UUID imageId, String email) {
        requireOwner(propertyId, email);
        PropertyImage image = imageRepository.findByIdAndPropertyIdAndRoomId(imageId, propertyId, roomId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Image not found"));
        delete(image);
    }

    private ImageResponse upload(UUID propertyId, UUID roomId, MultipartFile file, String altText) {
        String contentType = file == null ? "" : String.valueOf(file.getContentType()).toLowerCase(Locale.ROOT);
        if (file == null || file.isEmpty()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose an image to upload");
        if (file.getSize() > MAX_FILE_SIZE) throw new ResponseStatusException(HttpStatus.PAYLOAD_TOO_LARGE, "Images must be 10 MB or smaller");
        String extension = switch (contentType) {
            case "image/jpeg" -> "jpg";
            case "image/png" -> "png";
            case "image/webp" -> "webp";
            default -> throw new ResponseStatusException(HttpStatus.UNSUPPORTED_MEDIA_TYPE, "Only JPEG, PNG and WebP images are supported");
        };
        ensureStorageConfigured();
        try {
            validateImageSignature(contentType, file.getBytes());
        } catch (IOException exception) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Could not read uploaded image", exception);
        }
        String scope = roomId == null ? "property" : "rooms/" + roomId;
        String path = propertyId + "/" + scope + "/" + UUID.randomUUID() + "." + extension;
        try {
            storageClient.post()
                    .uri(storageObjectUrl(path))
                    .header("apikey", serviceRoleKey)
                    .header("Authorization", "Bearer " + serviceRoleKey)
                    .header("Content-Type", contentType)
                    .header("Cache-Control", "public, max-age=31536000, immutable")
                    .body(file.getBytes())
                    .retrieve().toBodilessEntity();
        } catch (Exception exception) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Image storage upload failed", exception);
        }

        try {
            List<PropertyImage> current = roomId == null
                    ? imageRepository.findByPropertyIdAndRoomIdIsNullOrderBySortOrderAscCreatedAtAsc(propertyId)
                    : imageRepository.findByPropertyIdAndRoomIdOrderBySortOrderAscCreatedAtAsc(propertyId, roomId);
            PropertyImage image = new PropertyImage();
            image.setPropertyId(propertyId);
            image.setRoomId(roomId);
            image.setStoragePath(path);
            image.setPublicUrl(publicObjectUrl(path));
            image.setAltText(StringUtils.hasText(altText) ? altText.trim() : null);
            image.setSortOrder(current.size());
            image.setPrimary(current.isEmpty());
            return ImageResponse.from(imageRepository.save(image));
        } catch (Exception exception) {
            try { deleteStorageObject(path); } catch (Exception ignored) { }
            throw exception;
        }
    }

    private ImageResponse update(PropertyImage image, UpdateImageRequest request, UUID propertyId, UUID roomId) {
        if (request.altText() != null) image.setAltText(request.altText().trim());
        if (request.sortOrder() != null) image.setSortOrder(request.sortOrder());
        if (Boolean.TRUE.equals(request.primary())) {
            List<PropertyImage> siblings = roomId == null
                    ? imageRepository.findByPropertyIdAndRoomIdIsNullOrderBySortOrderAscCreatedAtAsc(propertyId)
                    : imageRepository.findByPropertyIdAndRoomIdOrderBySortOrderAscCreatedAtAsc(propertyId, roomId);
            siblings.stream().filter(other -> !other.getId().equals(image.getId())).forEach(other -> other.setPrimary(false));
            image.setPrimary(true);
            imageRepository.saveAll(siblings);
        } else if (Boolean.FALSE.equals(request.primary())) {
            image.setPrimary(false);
        }
        return ImageResponse.from(imageRepository.save(image));
    }

    private void delete(PropertyImage image) {
        try {
            deleteStorageObject(image.getStoragePath());
        } catch (Exception exception) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Could not delete image from storage", exception);
        }
        boolean wasPrimary = Boolean.TRUE.equals(image.getPrimary());
        UUID propertyId = image.getPropertyId();
        UUID roomId = image.getRoomId();
        imageRepository.delete(image);
        imageRepository.flush();
        if (wasPrimary) {
            List<PropertyImage> siblings = roomId == null
                    ? imageRepository.findByPropertyIdAndRoomIdIsNullOrderBySortOrderAscCreatedAtAsc(propertyId)
                    : imageRepository.findByPropertyIdAndRoomIdOrderBySortOrderAscCreatedAtAsc(propertyId, roomId);
            if (!siblings.isEmpty()) {
                siblings.get(0).setPrimary(true);
                imageRepository.save(siblings.get(0));
            }
        }
    }

    private void deleteStorageObject(String path) {
        ensureStorageConfigured();
        storageClient.delete().uri(storageObjectUrl(path))
                .header("apikey", serviceRoleKey)
                .header("Authorization", "Bearer " + serviceRoleKey)
                .retrieve().toBodilessEntity();
    }

    private void requireOwner(UUID propertyId, String email) {
        var user = appUserRepository.findByEmail(email.trim().toLowerCase(Locale.ROOT))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED));
        if (propertyRepository.findByIdAndOwnerId(propertyId, user.getId()).isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Property not found");
        }
    }

    private void validateImageSignature(String contentType, byte[] bytes) {
        boolean valid = switch (contentType) {
            case "image/jpeg" -> bytes.length >= 3 && (bytes[0] & 0xff) == 0xff && (bytes[1] & 0xff) == 0xd8 && (bytes[2] & 0xff) == 0xff;
            case "image/png" -> bytes.length >= 8 && (bytes[0] & 0xff) == 0x89 && bytes[1] == 0x50 && bytes[2] == 0x4e && bytes[3] == 0x47 && bytes[4] == 0x0d && bytes[5] == 0x0a && bytes[6] == 0x1a && bytes[7] == 0x0a;
            case "image/webp" -> bytes.length >= 12 && bytes[0] == 'R' && bytes[1] == 'I' && bytes[2] == 'F' && bytes[3] == 'F' && bytes[8] == 'W' && bytes[9] == 'E' && bytes[10] == 'B' && bytes[11] == 'P';
            default -> false;
        };
        if (!valid) throw new ResponseStatusException(HttpStatus.UNSUPPORTED_MEDIA_TYPE, "The uploaded file is not a valid image of the declared type");
    }

    private void ensureStorageConfigured() {
        if (!StringUtils.hasText(supabaseUrl) || !StringUtils.hasText(serviceRoleKey) || !StringUtils.hasText(bucket)) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Supabase Storage is not configured on the API");
        }
    }

    private String storageObjectUrl(String path) {
        return supabaseUrl + "/storage/v1/object/" + UriUtils.encodePathSegment(bucket, StandardCharsets.UTF_8) + "/" + UriUtils.encodePath(path, StandardCharsets.UTF_8);
    }

    private String publicObjectUrl(String path) {
        return supabaseUrl + "/storage/v1/object/public/" + UriUtils.encodePathSegment(bucket, StandardCharsets.UTF_8) + "/" + UriUtils.encodePath(path, StandardCharsets.UTF_8);
    }
}
