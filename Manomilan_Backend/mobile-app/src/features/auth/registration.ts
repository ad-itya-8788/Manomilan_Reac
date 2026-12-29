export const mobileNumberInput = (value: string) =>
    value.replace(/\D/g, "").slice(0, 10);

export function loginIdentifierError(value: string, mode: "phone" | "email") {
    if (mode === "phone")
        return /^\d{10}$/.test(value) ? "" : "Enter a 10-digit mobile number.";
    return value.trim().length <= 255 &&
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())
        ? ""
        : "Enter a valid email address.";
}

export function registrationErrors(
    data: Record<string, string>,
    now = new Date(),
): Record<string, string> {
    const errors: Record<string, string> = {};
    for (const [key, label] of Object.entries({
        name: "Full name",
        birth_date: "Birth date",
        phone: "Mobile number",
        email: "Email address",
        password: "Password",
        password_confirmation: "Confirm password",
    })) {
        if (!data[key]?.trim()) errors[key] = `${label} is required.`;
    }
    if (data.name?.trim().length > 255)
        errors.name = "Use no more than 255 characters.";
    if (data.phone && !/^\d{10}$/.test(data.phone))
        errors.phone = "Enter a 10-digit mobile number.";
    if (
        data.email &&
        (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email.trim()) ||
            data.email.trim().length > 255)
    )
        errors.email = "Enter a valid email address.";
    if (
        data.password &&
        (data.password.length < 8 || data.password.length > 255)
    )
        errors.password = "Use 8 to 255 characters.";
    if (
        data.password_confirmation &&
        data.password !== data.password_confirmation
    )
        errors.password_confirmation = "Passwords do not match.";
    if (!["bride", "groom"].includes(data.gender))
        errors.gender = "Select Bride or Groom.";
    if (data.birth_date) {
        const birth = new Date(`${data.birth_date}T12:00:00`);
        const age = data.gender === "groom" ? 21 : 18;
        const cutoff = new Date(now);
        cutoff.setFullYear(cutoff.getFullYear() - age);
        const format = (date: Date) =>
            `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
        if (
            !/^\d{4}-\d{2}-\d{2}$/.test(data.birth_date) ||
            Number.isNaN(birth.getTime()) ||
            format(birth) !== data.birth_date
        )
            errors.birth_date = "Select a valid birth date.";
        else if (data.birth_date > format(cutoff))
            errors.birth_date = `${data.gender === "groom" ? "Grooms" : "Brides"} must be ${age} or older.`;
    }
    return errors;
}
