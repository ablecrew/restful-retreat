export const siteConfig = {
    url: "https://www.restful-retreat.org",
    name: "Restful Retreat",
    tagline: "Boutique stays in Kusa, Kisumu County",
    description:
        "Restful Retreat is a boutique accommodation collection in Kusa, along the Katito–Kendu Bay Road. Discover calm, beautifully considered apartments for restful stays.",
    email: "j85337413@gmail.com",
    phone: "+254716349640",
    location:
        "Kusa, along Katito–Kendu Bay Road, approximately 300 metres from the main road",
    shortLocation: "Kusa, Kisumu County, Kenya",
    addressLine: "Kusa, Katito–Kendu Bay Road, Kenya",
    responseTime: "Replies within one business day",
    currency: "KES",
    timezone: "Africa/Nairobi",
} as const;

export const mainNav = [
    { href: "/", label: "Home" },
    { href: "/apartments", label: "Apartments" },
    { href: "/amenities", label: "Amenities" },
    { href: "/location", label: "Location" },
    { href: "/about", label: "About" },
    { href: "/contact", label: "Contact" },
] as const;

export const accountNav = [
    { href: "/account", label: "Overview" },
    { href: "/account/bookings", label: "Bookings" },
    { href: "/account/payments", label: "Payments" },
    { href: "/account/notifications", label: "Notifications" },
    { href: "/account/profile", label: "Profile" },
    { href: "/account/security", label: "Security" },
] as const;

export const ownerNav = [
    { href: "/owner", label: "Overview" },
    { href: "/owner/properties", label: "Properties" },
    { href: "/owner/bookings", label: "Reservations" },
] as const;

export const superAdminNav = [
    { href: "/super-admin", label: "Overview" },
    { href: "/super-admin/users", label: "Privileged accounts" },
    { href: "/super-admin/audit-logs", label: "Audit logs" },
    { href: "/super-admin/all-users", label: "All users" },
    { href: "/super-admin/properties", label: "Properties" },
    { href: "/super-admin/payments", label: "Payments" },
    { href: "/super-admin/amenities", label: "Amenities" },
    { href: "/super-admin/assistant", label: "Assistant knowledge" },
    { href: "/super-admin/notifications", label: "Notifications" },
    { href: "/super-admin/contact-enquiries", label: "Contact enquiries" },
    { href: "/super-admin/api-inventory", label: "API inventory" },
] as const;

export const adminNav = [
    { href: "/admin", label: "Overview" },
    { href: "/admin/users", label: "Users" },
    { href: "/super-admin/properties", label: "Properties" },
    { href: "/super-admin/payments", label: "Payments" },
    { href: "/super-admin/amenities", label: "Amenities" },
    { href: "/super-admin/assistant", label: "Assistant knowledge" },
    { href: "/super-admin/notifications", label: "Notifications" },
    { href: "/super-admin/contact-enquiries", label: "Contact enquiries" },
] as const;

export const legalLinks = [
    { href: "/legal/general-booking-policies", label: "General Booking Policies" },
    { href: "/legal/privacy-policy", label: "Privacy Policy" },
    { href: "/legal/terms-and-conditions", label: "Terms & Conditions" },
    { href: "/legal/cancellation-policy", label: "Cancellation Policy" },
    { href: "/legal/cookie-policy", label: "Cookie Policy" },
] as const;

/** Brand photography — local files in /public/images (see CREDITS.md there). */
export const heroImages = {
    main: "https://images.pexels.com/photos/8082227/pexels-photo-8082227.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=2000&h=1400",
    about: "https://images.pexels.com/photos/8089172/pexels-photo-8089172.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=1600&h=1200",
    location: "https://images.pexels.com/photos/30255159/pexels-photo-30255159.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=1600&h=1200",
    detail: "https://images.pexels.com/photos/8146212/pexels-photo-8146212.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=1600&h=1200",
    arrival: "https://images.pexels.com/photos/29928529/pexels-photo-29928529.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=1600&h=1200",
} as const;

export const apiBaseUrl =
    process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/+$/, "") || "/api/v1";
