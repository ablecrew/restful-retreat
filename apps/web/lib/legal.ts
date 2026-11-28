
export type LegalSection = {
    id: string;
    heading: string;
    paragraphs?: string[];
    bullets?: string[];
    ownerReview?: string;
};

export type LegalDocument = {
    slug: string;
    title: string;
    summary: string;
    updated: string;
    sections: LegalSection[];
};

export const legalDocuments: Record<string, LegalDocument> = {
    "privacy-policy": {
        slug: "privacy-policy",
        title: "Privacy Policy",
        summary:
            "How Restful Retreat collects, uses and protects personal information when you browse, reserve a stay or pay for a booking.",
        updated: "28 November 2026",
        sections: [
            {
                id: "introduction",
                heading: "1. Introduction and scope",
                paragraphs: [
                    "Restful Retreat operates a boutique accommodation booking service in Kusa, along the Katito–Kendu Bay Road, Kenya. This policy explains how personal information is handled across this website and the services available through it.",
                    "This policy describes the data the platform processes and how that information is used, stored and protected.",
                ],
            },
            {
                id: "information-collected",
                heading: "2. Information we collect",
                bullets: [
                    "Account information you provide when registering.",
                    "Reservation information you provide when booking a stay.",
                    "Payment references and statuses returned by payment providers.",
                    "Technical information generated when your browser interacts with the service.",
                    "Notification records created as your booking progresses.",
                ],
                paragraphs: [
                    "We aim to collect only what is needed to hold a reservation, take payment and communicate with you about your stay.",
                ],
            },
            {
                id: "account-information",
                heading: "3. Account and registration information",
                paragraphs: [
                    "Registration collects your full name, email address, phone number and a password. Passwords are hashed by the backend using BCrypt; the plain password is never stored or logged.",
                    "Your role (guest, owner or administrator) determines which parts of the service you can access.",
                ],
            },
            {
                id: "booking-information",
                heading: "4. Booking and reservation information",
                paragraphs: [
                    "When you reserve a stay we record the property, room, arrival and departure dates, guest counts, the guest name, email address and phone number, any special requests you choose to provide, the nightly rate, total amount and reservation status.",
                    "Property owners can see the reservations made against their own properties. Guests can see only their own reservations.",
                ],
            },
            {
                id: "payment-information",
                heading: "5. Payment information and provider processing",
                paragraphs: [
                    "Payments are handled by Paystack (card and mobile money) and, where enabled, Safaricom M-Pesa through a direct STK push integration. We create and store a payment reference, the chosen provider, the amount, the currency, the phone number supplied for mobile money, and the status reported by the provider.",
                    "Card details are entered on the payment provider's own checkout page. Restful Retreat does not receive or store full card numbers, CVVs or mobile-money PINs.",
                ],
            },
            {
                id: "technical-information",
                heading: "6. Technical information and usage data",
                paragraphs: [
                    "Server logs may record request paths, timestamps and error information needed to operate and secure the service. Logs are not intended to contain passwords or full payment details.",
                ],
            },
            {
                id: "cookies",
                heading: "7. Cookies and similar technologies",
                paragraphs: [
                    "A single HTTP-only session cookie is used to keep you signed in. No advertising or analytics cookies are installed by this application. See the Cookie Policy for detail.",
                ],
            },
            {
                id: "purposes",
                heading: "8. Purposes and lawful basis",
                bullets: [
                    "Creating and securing your account.",
                    "Holding, confirming and administering reservations.",
                    "Processing payments and reconciling provider results.",
                    "Sending in-app notices about your booking and payments.",
                    "Preventing duplicate bookings, fraud and misuse.",
                    "Responding to enquiries you send us.",
                ],
            },
            {
                id: "sharing",
                heading: "9. Data sharing and service providers",
                paragraphs: [
                    "Booking information is shared with the owner of the property you reserve to the extent needed to host your stay. Payment providers receive the information needed to process a transaction.",
                    "We do not sell personal information.",
                ],
            },
            {
                id: "processors",
                heading: "10. Payment processors",
                paragraphs: [
                    "Paystack processes card and mobile-money payments and returns a transaction reference and status. Direct M-Pesa integration sends an STK push to the phone number you provide and receives a confirmation callback.",
                    "A payment is only treated as successful after our server has verified the provider result. A browser redirect alone never confirms a payment.",
                ],
            },
            {
                id: "security",
                heading: "11. Data storage and security",
                paragraphs: [
                    "Account and reservation records are stored in a PostgreSQL database hosted by Supabase. Only the Restful Retreat backend service connects to it; the website itself holds no database credentials. Passwords are hashed with BCrypt, and administrative capabilities are enforced by the backend rather than the interface.",
                ],
            },
            {
                id: "retention",
                heading: "12. Data retention",
                paragraphs: [
                    "Records are kept while your account remains active and afterwards only as long as needed for legal, accounting or dispute-resolution purposes.",
                ],
            },
            {
                id: "rights",
                heading: "13. Your privacy rights",
                bullets: [
                    "Request access to the personal information held about you.",
                    "Ask for inaccurate information to be corrected.",
                    "Ask for deletion where there is no overriding legal obligation to retain it.",
                    "Object to or restrict certain processing.",
                    "Withdraw consent for optional communications.",
                ],
            },
            {
                id: "marketing",
                heading: "14. Marketing communications and consent",
                paragraphs: [
                    "Transactional notices about your reservations and payments are part of the service. Promotional messages, if introduced, will require a clear opt-in and an easy way to opt out.",
                ],
            },
            {
                id: "children",
                heading: "15. Children's privacy",
                paragraphs: [
                    "Accounts are intended for adults. Children may be recorded as guests on a reservation made by an adult, but children cannot create accounts.",
                ],
            },
            {
                id: "transfers",
                heading: "16. International data transfers",
                paragraphs: [
                    "Some service providers may process information outside Kenya.",
                ],
            },
            {
                id: "changes",
                heading: "17. Policy changes",
                paragraphs: [
                    "This policy will be updated when the way we handle information changes. The effective date is shown at the top of the page.",
                ],
            },
            {
                id: "contact",
                heading: "18. Contact and privacy enquiries",
                paragraphs: [
                    "Privacy questions can be sent to j85337413@gmail.com. This address is also used for booking and arrival enquiries.",
                ],
            },
        ],
    },

    "terms-and-conditions": {
        slug: "terms-and-conditions",
        title: "Terms & Conditions",
        summary:
            "The basis on which Restful Retreat offers accommodation discovery, reservations and payment on this website.",
        updated: "28 November 2026",
        sections: [
            {
                id: "introduction",
                heading: "1. Introduction and acceptance",
                paragraphs: [
                    "These terms govern the use of the Restful Retreat booking platform and any reservation made through it. By creating an account or making a reservation you agree to them.",
                ],
            },
            {
                id: "definitions",
                heading: "2. Definitions",
                paragraphs: [
                    "“Restful Retreat”, “we” and “us” refer to the accommodation business operating under that name in Kusa, Kenya. “Guest” means a person who reserves accommodation. “Owner” means a person permitted to publish accommodation on the platform. “Reservation” means a booking record created through the platform, which becomes confirmed only after payment is verified.",
                ],
            },
            {
                id: "eligibility",
                heading: "3. Eligibility and account responsibilities",
                paragraphs: [
                    "You must be able to enter into a binding contract to make a reservation. You are responsible for keeping your login credentials confidential and for activity under your account.",
                    "Owner and administrator access is granted by us and enforced on the server. Attempting to access areas or records that are not yours is prohibited.",
                ],
            },
            {
                id: "accurate-information",
                heading: "4. Accurate user information",
                paragraphs: [
                    "You agree to provide accurate names, contact details and guest counts. Reservations made with false information may be cancelled.",
                ],
            },
            {
                id: "listings",
                heading: "5. Accommodation listings",
                paragraphs: [
                    "Listings, rooms, capacities, amenities and nightly rates are supplied by property owners and stored in the platform. Published listings are available to view without an account.",
                ],
            },
            {
                id: "booking-requests",
                heading: "6. Booking requests and reservation confirmation",
                paragraphs: [
                    "Submitting the booking form creates a reservation in an awaiting-payment state. It does not by itself confirm your stay. A reservation is confirmed only when the payment provider's successful result has been verified by our server.",
                    "If availability changes between viewing a property and submitting the request, the reservation service will reject the request and ask you to choose different dates or a different room.",
                ],
            },
            {
                id: "prices",
                heading: "7. Booking prices and currency",
                paragraphs: [
                    "All amounts are displayed in Kenyan Shillings (KES) and are calculated by the reservation service from stored nightly rates multiplied by the number of nights. The total returned when the reservation is created is the authoritative amount.",
                ],
            },
            {
                id: "payment-obligations",
                heading: "8. Payment obligations",
                paragraphs: [
                    "You agree to pay the full amount due for your reservation. Reservations that remain unpaid may be cancelled or expire.",
                ],
            },
            {
                id: "payment-processing",
                heading: "9. M-Pesa and card payment processing",
                paragraphs: [
                    "Card and mobile-money payments are processed by third-party providers under their own terms. Card details are entered on the provider's page. For direct M-Pesa payments, an STK push is sent to the phone number you supply and you authorise it with your M-Pesa PIN.",
                ],
            },
            {
                id: "verification",
                heading: "10. Payment verification and failed transactions",
                paragraphs: [
                    "We verify payment status with the provider on the server. A redirect to a success page is not proof of payment. If the outcome is uncertain, do not initiate a second payment; we reconcile pending attempts before accepting new ones.",
                ],
            },
            {
                id: "cancellation",
                heading: "11. Cancellation and modification policy",
                paragraphs: [
                    "The cancellation windows, fees and modification rules are set out in the Cancellation Policy and General Booking Policies.",
                ],
            },
            {
                id: "refunds",
                heading: "12. Refund policy",
                paragraphs: [
                    "Refunds are handled in accordance with the Cancellation Policy and General Booking Policies. Refunds are subject to review and are not issued automatically by the platform.",
                ],
            },
            {
                id: "guest-responsibilities",
                heading: "13. Guest responsibilities",
                bullets: [
                    "Respect the property, neighbours and quiet hours.",
                    "Respect the stated guest capacity and room allocation.",
                    "Report damage promptly and settle any agreed charges.",
                    "Provide accurate arrival information.",
                ],
            },
            {
                id: "owner-responsibilities",
                heading: "14. Property-owner responsibilities",
                bullets: [
                    "Publish accurate rooms, rates, capacities and amenities.",
                    "Keep availability current and honour confirmed reservations.",
                    "Maintain the property in a safe, clean and habitable condition.",
                    "Handle guest information only for the purpose of the stay.",
                ],
            },
            {
                id: "accuracy",
                heading: "15. Property availability and listing accuracy",
                paragraphs: [
                    "Availability is recalculated when a reservation is created. Photographs are illustrative of the accommodation offered, but owners are responsible for keeping listing content accurate.",
                ],
            },
            {
                id: "prohibited",
                heading: "16. Prohibited activities",
                bullets: [
                    "Attempting to bypass authentication or access another person's records.",
                    "Automated scraping or bulk requests that disrupt the service.",
                    "Providing false booking or payment information.",
                    "Using the service for unlawful purposes.",
                ],
            },
            {
                id: "intellectual-property",
                heading: "17. Intellectual property",
                paragraphs: [
                    "The Restful Retreat name, brand elements, website design and written content remain the property of the business. Photography may be supplied by third-party licensors and must not be reused without permission.",
                ],
            },
            {
                id: "availability",
                heading: "18. Service availability and technical interruptions",
                paragraphs: [
                    "The service is provided on an availability basis. Maintenance, provider outages or network failures may interrupt access. Where a reservation is affected we will use reasonable efforts to help.",
                ],
            },
            {
                id: "liability",
                heading: "19. Liability limitations",
                paragraphs: [
                    "Restful Retreat Kusa will not be held liable for injury, loss, or damage caused by failure to follow house rules or instructions from staff.",
                ],
            },
            {
                id: "indemnity",
                heading: "20. Indemnity",
                paragraphs: [
                    "You are responsible for losses, damage or costs arising from your breach of these Terms & Conditions or misuse of the platform, subject to applicable law.",
                ],
            },
            {
                id: "disputes",
                heading: "21. Dispute resolution",
                paragraphs: [
                    "Guests are encouraged to contact Restful Retreat management first so that booking, payment or accommodation concerns can be reviewed and resolved where possible.",
                ],
            },
            {
                id: "governing-law",
                heading: "22. Governing law and jurisdiction",
                paragraphs: [
                    "These terms apply to the accommodation services operated by Restful Retreat Kusa in Kenya. Any legal matters will be handled in accordance with applicable Kenyan law.",
                ],
            },
            {
                id: "changes",
                heading: "23. Changes to these terms",
                paragraphs: [
                    "These terms may be updated. The version in force when a reservation is made applies to that reservation.",
                ],
            },
            {
                id: "contact",
                heading: "24. Contact information",
                paragraphs: [
                    "Questions about these terms can be sent to j85337413@gmail.com. The business is located in Kusa, along the Katito–Kendu Bay Road, approximately 300 metres from the main road.",
                ],
            },
        ],
    },

    "cookie-policy": {
        slug: "cookie-policy",
        title: "Cookie Policy",
        summary:
            "What cookies this website uses, why they are needed and how you can control them.",
        updated: "28 November 2026",
        sections: [
            {
                id: "what-are-cookies",
                heading: "1. What cookies are",
                paragraphs: [
                    "Cookies are small text files stored by your browser. They allow a website to recognise your browser across requests.",
                ],
            },
            {
                id: "why",
                heading: "2. Why this website uses cookies",
                paragraphs: [
                    "Cookies are used only to operate the service securely, principally to keep you signed in.",
                ],
            },
            {
                id: "essential",
                heading: "3. Essential cookies",
                paragraphs: [
                    "The application uses one essential authentication cookie. Without it, signing in and managing a reservation would not function.",
                ],
            },
            {
                id: "session",
                heading: "4. Authentication and session cookies",
                bullets: [
                    "Name: SESSION.",
                    "Purpose: identifies your signed-in session between requests.",
                    "Attributes: HTTP-only, Secure and SameSite=Lax in production.",
                    "Duration: the session expires after the configured session inactivity period.",
                ],
            },
            {
                id: "preferences",
                heading: "5. Preferences",
                paragraphs: [
                    "No preference cookies are currently stored.",
                ],
            },
            {
                id: "analytics",
                heading: "6. Analytics cookies",
                paragraphs: [
                    "No analytics cookies or analytics tools are installed in this application. If analytics are introduced, this policy and a consent mechanism will be added first.",
                ],
            },
            {
                id: "marketing",
                heading: "7. Marketing cookies",
                paragraphs: [
                    "No marketing, advertising or social-media tracking cookies are installed.",
                ],
            },
            {
                id: "duration",
                heading: "8. Cookie duration",
                paragraphs: [
                    "The authentication session cookie remains valid according to the configured session inactivity period. It is removed when you sign out or when the session expires.",
                ],
            },
            {
                id: "third-party",
                heading: "9. Third-party cookies",
                paragraphs: [
                    "When you are redirected to the payment provider's checkout page, that provider may set its own cookies under its own policy. The Restful Retreat pages themselves do not set third-party cookies.",
                ],
            },
            {
                id: "consent",
                heading: "10. Consent and cookie controls",
                paragraphs: [
                    "Because the only cookie used is essential for authentication, no consent banner is currently shown. If non-essential cookies are added, prior consent will be requested.",
                ],
            },
            {
                id: "browser",
                heading: "11. Browser cookie settings",
                paragraphs: [
                    "You can block or delete cookies in your browser settings. Blocking the session cookie will prevent you from signing in and completing a reservation.",
                ],
            },
            {
                id: "updates",
                heading: "12. Policy updates",
                paragraphs: [
                    "This policy will be updated if the cookie set changes.",
                ],
            },
            {
                id: "contact",
                heading: "13. Contact details",
                paragraphs: [
                    "Questions about cookies can be sent to j85337413@gmail.com.",
                ],
            },
        ],
    },

    "cancellation-policy": {
        slug: "cancellation-policy",
        title: "Cancellation Policy",
        summary:
            "The cancellation, no-show and refund rules for Restful Retreat Kusa.",
        updated: "28 November 2026",
        sections: [
            {
                id: "status",
                heading: "1. Policy status",
                paragraphs: [
                    "This policy explains the cancellation and refund arrangements applicable to reservations at Restful Retreat Kusa.",
                    "Cancellations are recorded against the reservation. Any applicable refund is reviewed and processed in accordance with the rules below.",
                ],
            },
            {
                id: "windows",
                heading: "2. Cancellation windows",
                bullets: [
                    "Cancellation 7 days or more before arrival: Full deposit refund minus transaction charges.",
                    "Cancellation 3 to 6 days before arrival: 50% of deposit refunded.",
                    "Cancellation less than 48 hours before arrival or no-show: Deposit is non-refundable.",
                ],
            },
            {
                id: "guest-cancellations",
                heading: "3. Guest cancellations",
                paragraphs: [
                    "A guest can cancel an awaiting-payment or confirmed reservation from their account. The reservation status changes to cancelled immediately and any pending payment attempt is closed.",
                    "The applicable refund, if any, is determined by the cancellation period and the approved refund rules.",
                ],
            },
            {
                id: "owner-cancellations",
                heading: "4. Owner cancellations",
                paragraphs: [
                    "Owners can cancel a reservation in the owner dashboard where the backend permits it. The guest is notified in-app.",
                    "If Restful Retreat cancels due to unavoidable circumstances, a full refund or free rescheduling will be offered.",
                ],
            },
            {
                id: "no-show",
                heading: "5. No-show rules",
                paragraphs: [
                    "If a guest does not arrive for a confirmed reservation and has not arranged a cancellation or rescheduling with management, the deposit is non-refundable.",
                ],
            },
            {
                id: "refund-eligibility",
                heading: "6. Refund eligibility",
                paragraphs: [
                    "Refund eligibility is determined by the time of cancellation and the applicable cancellation window.",
                    "Refunds are not automatic. Each cancelled paid reservation is reviewed against the applicable policy before any refund is made.",
                ],
            },
            {
                id: "refund-timelines",
                heading: "7. Refund processing timelines",
                paragraphs: [
                    "Refund requests are reviewed by management. The processing time may depend on the payment method and the relevant payment provider.",
                ],
            },
            {
                id: "provider-fees",
                heading: "8. Payment-provider fees",
                paragraphs: [
                    "Transaction charges may be deducted from the refundable amount where applicable.",
                ],
            },
            {
                id: "exceptional",
                heading: "9. Exceptional circumstances",
                paragraphs: [
                    "If Restful Retreat cancels a reservation due to unavoidable circumstances, the guest will be offered a full refund or free rescheduling, subject to availability.",
                ],
            },
            {
                id: "contact",
                heading: "10. Support contact",
                paragraphs: [
                    "For cancellation help, email j85337413@gmail.com with your reservation reference. Our team replies within one business day.",
                ],
            },
        ],
    },

    "general-booking-policies": {
        slug: "general-booking-policies",
        title: "General Booking Policies",
        summary:
            "Booking, deposit, check-in, cancellation, rescheduling, guest conduct and safety policies for Restful Retreat Kusa.",
        updated: "28 November 2026",
        sections: [
            {
                id: "booking-reservation",
                heading: "1. Booking & Reservation",
                bullets: [
                    "All bookings must be made in advance via call, WhatsApp, or in person.",
                    "A booking is only confirmed after payment of the required deposit.",
                    "First come, first served. No booking is held without a deposit.",
                ],
            },
            {
                id: "payment-deposit",
                heading: "2. Payment & Deposit",
                bullets: [
                    "A deposit of 50% of the total amount is required to confirm your booking.",
                    "The remaining balance must be paid in full on arrival before check-in.",
                    "We accept M-Pesa, bank transfer, and cash.",
                    "Prices are per night, per unit, unless stated otherwise.",
                ],
            },
            {
                id: "check-in-out",
                heading: "3. Check-In & Check-Out",
                bullets: [
                    "Check-In: From 12:00 PM (Noon).",
                    "Check-Out: By 11:00 AM.",
                    "Early check-in or late check-out is allowed only if the unit is available and must be arranged in advance. Extra charges may apply.",
                    "Guests must present a valid ID on check-in.",
                ],
            },
            {
                id: "cancellation-refund",
                heading: "4. Cancellation & Refund Policy",
                bullets: [
                    "Cancellation 7 days or more before arrival: Full deposit refund minus transaction charges.",
                    "Cancellation 3 to 6 days before arrival: 50% of deposit refunded.",
                    "Cancellation less than 48 hours before arrival or no-show: Deposit is non-refundable.",
                    "If we cancel due to unavoidable circumstances, a full refund or free rescheduling will be offered.",
                ],
            },
            {
                id: "rescheduling",
                heading: "5. Rescheduling",
                bullets: [
                    "Guests can reschedule once, free of charge, if notice is given at least 72 hours before arrival.",
                    "Rescheduling is subject to availability.",
                ],
            },
            {
                id: "number-of-guests",
                heading: "6. Number of Guests",
                bullets: [
                    "Each unit has a maximum guest capacity. Please confirm before booking.",
                    "Extra guests beyond the stated capacity will attract an extra charge.",
                    "Visitors must be declared at the reception. Unregistered overnight visitors are not allowed.",
                ],
            },
            {
                id: "house-rules",
                heading: "7. House Rules",
                bullets: [
                    "No smoking inside the rooms. Smoking is allowed in designated outdoor areas only.",
                    "No loud music or noise after 10:00 PM to respect other guests.",
                    "No illegal drugs or illegal activities on the premises.",
                    "Guests are responsible for any damage, loss, or breakage of property during their stay. The cost will be charged to the guest.",
                ],
            },
            {
                id: "children-pets",
                heading: "8. Children & Pets",
                bullets: [
                    "Children are welcome but must be supervised by an adult at all times.",
                    "Pets are allowed only with prior approval from management.",
                ],
            },
            {
                id: "safety-security",
                heading: "9. Safety & Security",
                bullets: [
                    "Guests are advised to keep valuables safe. Management is not liable for loss of personal items left unattended.",
                    "Please lock doors and windows when leaving the unit.",
                    "Report any incident to management immediately.",
                ],
            },
            {
                id: "restaurant-events",
                heading: "10. Restaurant, Meetings & Events",
                bullets: [
                    "Restaurant services are available to all guests and walk-ins.",
                    "For meetings, birthdays, weddings or other events, a separate booking and deposit is required.",
                    "Outside food and drinks for events must be approved by management in advance.",
                ],
            },
            {
                id: "liability",
                heading: "11. Liability",
                paragraphs: [
                    "Restful Retreat Kusa will not be held liable for injury, loss, or damage caused by failure to follow house rules or instructions from staff.",
                ],
            },
            {
                id: "contact",
                heading: "12. Bookings and Enquiries",
                paragraphs: [
                    "James Juma Ombago — CEO, Restful Retreat Kusa.",
                    "Phone / WhatsApp: +254716349640.",
                    "Located 300M off Katito - Kendu Bay Road.",
                ],
            },
        ],
    },
};

export const legalSlugs = Object.keys(legalDocuments);
