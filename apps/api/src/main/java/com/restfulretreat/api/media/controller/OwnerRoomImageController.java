package com.restfulretreat.api.media.controller;

import com.restfulretreat.api.media.dto.ImageResponse;
import com.restfulretreat.api.media.dto.UpdateImageRequest;
import com.restfulretreat.api.media.service.PropertyImageService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/owner/properties/{propertyId}/rooms/{roomId}/images")
public class OwnerRoomImageController {
    private final PropertyImageService imageService;
    public OwnerRoomImageController(PropertyImageService imageService) { this.imageService = imageService; }

    @GetMapping
    public List<ImageResponse> list(@PathVariable UUID propertyId, @PathVariable UUID roomId, Authentication authentication) {
        return imageService.roomImages(propertyId, roomId, authentication.getName());
    }

    @PostMapping(consumes = "multipart/form-data")
    @ResponseStatus(HttpStatus.CREATED)
    public ImageResponse upload(@PathVariable UUID propertyId, @PathVariable UUID roomId,
                                @RequestPart("file") MultipartFile file,
                                @RequestParam(required = false) String altText, Authentication authentication) {
        return imageService.uploadRoomImage(propertyId, roomId, authentication.getName(), file, altText);
    }

    @PatchMapping("/{imageId}")
    public ImageResponse update(@PathVariable UUID propertyId, @PathVariable UUID roomId, @PathVariable UUID imageId,
                                @Valid @RequestBody UpdateImageRequest request, Authentication authentication) {
        return imageService.updateRoomImage(propertyId, roomId, imageId, authentication.getName(), request);
    }

    @DeleteMapping("/{imageId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable UUID propertyId, @PathVariable UUID roomId,
                       @PathVariable UUID imageId, Authentication authentication) {
        imageService.deleteRoomImage(propertyId, roomId, imageId, authentication.getName());
    }
}
