import type { TextInputProps } from "react-native";

const range = (min: number, max: number) =>
    Array.from({ length: max - min + 1 }, (_, index) => String(min + index));
const ages = range(18, 100);
const heights = range(120, 220);
const siblings = range(0, 20);
const occupations = ["Accountant", "Advocate", "Architect", "Banker", "Chartered Accountant", "Civil Servant", "Consultant", "Dentist", "Designer", "Doctor", "Engineer", "Entrepreneur", "Farmer", "Freelancer", "Manager", "Nurse", "Pharmacist", "Professor", "Researcher", "Software Engineer", "Teacher", "Business", "Private sector", "Government service", "Self-employed", "Agriculture", "Homemaker", "Retired", "Student", "Not working"];
const sectors = ["Agriculture", "Automotive", "Banking", "Construction", "Consulting", "Defence", "E-commerce", "Energy", "Hospitality", "Insurance", "Legal", "Logistics", "Media", "Pharmaceuticals", "Real Estate", "Research", "Retail", "Telecommunications", "Textiles", "IT", "Engineering", "Healthcare", "Education", "Finance", "Law", "Manufacturing", "Government"];
const education = ["10th", "12th", "Diploma", "Graduate", "Postgraduate", "Doctorate", "Professional qualification"];
const familyValues = ["Traditional", "Modern", "Liberal"];
const finances = ["Lower", "Middle", "Upper"];
const cities = ["Pune", "Mumbai", "Nagpur", "Nashik", "Chhatrapati Sambhajinagar", "Solapur", "Kolhapur", "Sangli", "Jalgaon", "Thane", "Navi Mumbai", "Ahmedabad", "Surat", "Vadodara", "Rajkot", "Jaipur", "Udaipur", "Indore", "Bhopal", "Delhi", "Bengaluru", "Hyderabad", "Chennai", "Kolkata"];

// Values are stored as submitted. Suggestions also accept unlisted entries.
export const profileChoices: Record<string, string[]> = {
    "field.brothers": siblings, "field.sisters": siblings,
    "pref.age_from": ages, "pref.age_to": ages,
};
export const profileSuggestions: Record<string, string[]> = {
    "field.profile_creator_relation": ["Self", "Father", "Mother", "Brother", "Sister", "Guardian", "Relative", "Friend"],
    "field.marital_status": ["Unmarried", "Divorced", "Widowed", "Separated"],
    "field.height": heights, "pref.height_from": heights, "pref.height_to": heights,
    "field.father_occupation": occupations, "field.mother_occupation": occupations,
    "field.profession": occupations, "field.field_of_working": sectors,
    "field.education": education,
    "field.mother_tongue": ["Marathi", "Hindi", "Gujarati", "Marwari", "Kannada", "English", "Tamil", "Telugu", "Bengali", "Punjabi", "Malayalam", "Konkani", "Sindhi", "Odia", "Assamese", "Kashmiri", "Nepali", "Sanskrit", "Maithili", "Urdu", "Dogri", "Bodo", "Santali", "Manipuri", "Rajasthani", "Kutchi", "Tulu", "Bhojpuri"],
    "field.family_values": familyValues, "field.family_financial_status": finances,
    "field.place_of_birth": cities, "field.father_native_place": cities,
    "field.annual_income": ["0", "100000", "200000", "300000", "400000", "500000", "600000", "800000", "1000000", "1200000", "1500000", "2000000", "2500000", "5000000"],
    "pref.expected_income": ["Any", "Under ₹3 lakh", "₹3–5 lakh", "₹5–10 lakh", "₹10–15 lakh", "₹15–25 lakh", "Above ₹25 lakh"],
    "pref.preferred_education": ["Any", ...education], "pref.preferred_working_field": ["Any", ...sectors],
    "pref.working_partner": ["Yes", "No", "Any", "Doesn't matter"], "pref.family_type": ["Joint", "Nuclear", "Any"],
    "pref.family_values": ["Any", ...familyValues], "pref.financial_background": ["Any", ...finances],
};

export type ProfileFieldDefinition = {
    key: string;
    label: string;
    placeholder: string;
    required?: boolean;
    multiline?: boolean;
    keyboardType?: TextInputProps["keyboardType"];
    maxLength?: number;
};

export type ProfileSectionDefinition = {
    id: string;
    title: string;
    icon: string;
    fields: ProfileFieldDefinition[];
};

const field = (
    key: string,
    label: string,
    placeholder: string,
    options: Omit<ProfileFieldDefinition, "key" | "label" | "placeholder"> = {},
): ProfileFieldDefinition => ({ key, label, placeholder, ...options });

export const preferenceFieldDefinitions: ProfileFieldDefinition[] = [
    field("age_from", "Minimum age", "Select the minimum age", {
        keyboardType: "numeric",
    }),
    field("age_to", "Maximum age", "Select the maximum age", {
        keyboardType: "numeric",
    }),
    field("height_from", "Minimum height", "Select the minimum height"),
    field("height_to", "Maximum height", "Select the maximum height"),
    field("preferred_religion", "Religion", "Select a preferred religion"),
    field("preferred_caste", "Community", "Select a preferred community"),
    field("preferred_sub_caste", "Preferred sub caste", "Select a preferred sub caste"),
    field("preferred_education", "Education", "Select preferred education"),
    field(
        "preferred_working_field",
        "Profession / field",
        "Select a preferred profession or field",
    ),
    field(
        "working_partner",
        "Working partner preference",
        "Select your working partner preference",
    ),
    field("expected_income", "Income expectations", "Select an income range"),
    field("preferred_country", "Country", "Select a preferred country"),
    field("preferred_state", "State", "Select a preferred state"),
    field("preferred_city", "City", "Select a preferred city"),
    field("family_type", "Family type", "Select a preferred family type"),
    field("family_values", "Family values", "Select preferred family values"),
    field(
        "financial_background",
        "Family background",
        "Select a preferred family background",
    ),
    field(
        "other_expectations",
        "Other expectations",
        "Share any other partner preferences",
        { multiline: true, maxLength: 5000 },
    ),
];

export const profileSections: ProfileSectionDefinition[] = [
    {
        id: "personal",
        title: "Personal information",
        icon: "person-outline",
        fields: [
            field("full_name", "Full name", "Enter your full name", {
                required: true,
                maxLength: 255,
            }),
            field("gender", "Gender", "Select your gender", {
                required: true,
            }),
            field("birth_date", "Date of birth", "Select your date of birth", {
                required: true,
            }),
            field(
                "profile_creator_relation",
                "Profile created by",
                "Select your relationship to the profile",
            ),
            field(
                "profile_creator_name",
                "Profile creator name",
                "Enter the profile creator's name",
                { maxLength: 255 },
            ),
            field("height", "Height", "Select your height", {
                keyboardType: "decimal-pad",
                maxLength: 50,
            }),
            field(
                "marital_status",
                "Marital status",
                "Select your marital status",
                { maxLength: 50 },
            ),
        ],
    },
    {
        id: "family",
        title: "Family details",
        icon: "people-outline",
        fields: [
            field("father_name", "Father's name", "Enter your father's name", {
                maxLength: 255,
            }),
            field(
                "father_occupation",
                "Father's occupation",
                "Enter your father's occupation",
                { maxLength: 5000 },
            ),
            field(
                "father_native_place",
                "Father's native place",
                "Enter your father's native place",
                { maxLength: 5000 },
            ),
            field("mother_name", "Mother's name", "Enter your mother's name", {
                maxLength: 255,
            }),
            field(
                "mother_occupation",
                "Mother's occupation",
                "Enter your mother's occupation",
                { maxLength: 5000 },
            ),
            field("brothers", "Number of brothers", "Enter the number", {
                keyboardType: "number-pad",
            }),
            field("sisters", "Number of sisters", "Enter the number", {
                keyboardType: "number-pad",
            }),
            field(
                "family_financial_status",
                "Family financial background",
                "Select your family's financial background",
                { maxLength: 255 },
            ),
        ],
    },
    {
        id: "education-career",
        title: "Education & career",
        icon: "school-outline",
        fields: [
            field("education", "Education", "Select your qualification", {
                maxLength: 255,
            }),
            field("degree", "Degree / qualification", "Enter your degree", {
                maxLength: 5000,
            }),
            field(
                "college",
                "College / university",
                "Enter your college or university",
                { maxLength: 5000 },
            ),
            field("profession", "Occupation", "Enter your occupation", {
                maxLength: 5000,
            }),
            field(
                "field_of_working",
                "Field of work",
                "Select your field of work",
                { maxLength: 5000 },
            ),
            field(
                "organisation",
                "Organisation",
                "Enter your organisation",
                { maxLength: 5000 },
            ),
            field("designation", "Designation", "Enter your designation", {
                maxLength: 5000,
            }),
            field("annual_income", "Annual income", "Select your annual income", {
                keyboardType: "decimal-pad",
                maxLength: 255,
            }),
        ],
    },
    {
        id: "religious-community",
        title: "Religious & community details",
        icon: "sparkles-outline",
        fields: [
            field("religion", "Religion", "Select your religion", {
                maxLength: 255,
            }),
            field("caste", "Community", "Select your community", {
                maxLength: 255,
            }),
            field("sub_caste", "Sub caste", "Select your sub caste"),
            field(
                "horoscope_caste",
                "Horoscope community",
                "Enter your horoscope community",
                { maxLength: 191 },
            ),
            field(
                "horoscope_sub_caste",
                "Horoscope sub-community",
                "Enter your horoscope sub-community",
                { maxLength: 191 },
            ),
        ],
    },
    {
        id: "lifestyle",
        title: "Lifestyle details",
        icon: "heart-outline",
        fields: [
            field("mother_tongue", "Mother tongue", "Select your mother tongue", {
                maxLength: 255,
            }),
            field("family_values", "Family values", "Select your family values", {
                maxLength: 255,
            }),
        ],
    },
    {
        id: "location",
        title: "Address & location",
        icon: "location-outline",
        fields: [
            field("country", "Country", "Select your country", {
                maxLength: 255,
            }),
            field("state", "State", "Select your state", {
                maxLength: 255,
            }),
            field("district", "District", "Select district", { maxLength: 255 }),
            field("taluka", "Taluka / Subdistrict", "Select taluka", { maxLength: 255 }),
            field("city", "City / Locality", "Select your city or locality", {
                maxLength: 255,
            }),
        ],
    },
    {
        id: "about",
        title: "About me",
        icon: "chatbubble-ellipses-outline",
        fields: [
            field("about", "About me", "Tell us a little about yourself", {
                multiline: true,
                maxLength: 5000,
            }),
        ],
    },
    {
        id: "birth-details",
        title: "Birth details",
        icon: "calendar-outline",
        fields: [
            field("place_of_birth", "Place of birth", "Enter your birth place", {
                maxLength: 5000,
            }),
            field("time_of_birth", "Time of birth", "Select time of birth"),
            field("birth_time_ampm", "AM or PM", "Select AM or PM", {
                maxLength: 2,
            }),
        ],
    },
    {
        id: "partner-preferences",
        title: "Partner preferences",
        icon: "options-outline",
        fields: preferenceFieldDefinitions,
    },
];

export const preferenceFields: [string, string][] =
    preferenceFieldDefinitions.map(({ key, label }) => [key, label]);
