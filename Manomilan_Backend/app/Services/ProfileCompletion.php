<?php

namespace App\Services;

use App\Preference;
use App\Profile;
use App\ProfilePartnerPreference;
use App\Support\MobilePolicy;
use App\Support\SchemaState;
use Illuminate\Support\Facades\Storage;

final class ProfileCompletion
{
    public static function presentPreference(Preference|ProfilePartnerPreference|null $preference): ?array
    {
        if (! $preference) {
            return null;
        }

        return [
            'preferred_religion' => $preference->preferred_religion,
            'preferred_caste' => $preference->preferred_caste,
            'preferred_sub_caste' => $preference->preferred_sub_caste,
            'age_from' => $preference->age_from,
            'age_to' => $preference->age_to,
            'height_from' => $preference->height_from,
            'height_to' => $preference->height_to,
            'preferred_education' => $preference->preferred_education,
            'preferred_working_field' => $preference->preferred_working_field,
            'working_partner' => $preference->working_partner,
            'expected_income' => $preference->expected_income,
            'family_type' => $preference->family_type,
            'financial_background' => $preference->financial_background,
            'family_values' => $preference->family_values,
            'preferred_location' => $preference->preferred_location,
            'preferred_country' => $preference->preferred_country,
            'preferred_state' => $preference->preferred_state,
            'preferred_city' => $preference->preferred_city,
            'other_expectations' => $preference->other_expectations,
        ];
    }

    public static function profileDetails(Profile $profile): array
    {
        $profile->loadMissing(['familyDetails', 'educations', 'employments', 'religionDetails']);
        $addresses = is_array($profile->addresses) ? $profile->addresses : [];
        $metadata = is_array($addresses['metadata'] ?? null) ? $addresses['metadata'] : [];
        $current = is_array($addresses['current'] ?? null) ? $addresses['current'] : [];
        $permanent = is_array($addresses['permanent'] ?? null) ? $addresses['permanent'] : [];
        $reference = is_array($addresses['reference'] ?? null) ? $addresses['reference'] : [];
        $religion = $profile->religionDetails;
        $family = $profile->familyDetails;
        $education = $profile->educations?->sortBy('id')->values() ?? collect();
        $employment = $profile->employments?->sortByDesc('id')->first();

        return [
            'religion' => $religion?->religion,
            'caste' => $religion?->caste,
            'sub_caste' => $religion?->sub_caste,
            'marital_status' => $metadata['marital_status'] ?? $profile->marital_status,
            'height' => $profile->height_cm,
            'weight' => $profile->weight_kg,
            'having_specs_lenses' => $metadata['having_specs_lenses']
                ?? ($profile->has_spectacles ? 'Specs' : 'None'),
            'blood_group' => $profile->blood_group,
            'mother_tongue' => $profile->mother_tongue,
            'language' => is_array($profile->languages) ? implode(', ', $profile->languages) : $profile->languages,
            'special_cases' => $profile->special_cases,
            'source_of_information' => $metadata['source_of_information'] ?? $profile->source_of_information,
            'reference_name' => $reference['name'] ?? null,
            'reference_relation' => $reference['relation'] ?? null,
            'reference_contact' => $reference['contact'] ?? null,
            'reference_address' => $reference['address'] ?? null,
            'reference_email' => $reference['email'] ?? null,
            'about' => $profile->about_me,
            'address' => $current['address'] ?? null,
            'permanent_address' => $permanent['address'] ?? null,
            'country' => $current['country'] ?? null,
            'state' => $current['state'] ?? null,
            'district' => $current['district'] ?? null,
            'city' => $current['city'] ?? null,
            'taluka' => $current['taluka'] ?? null,
            'village' => $current['village'] ?? null,
            'pincode' => $current['pincode'] ?? null,
            'education' => $education->get(0)?->education_level ?: $education->get(0)?->degree_name,
            'degree' => $education->get(0)?->degree_name,
            'degree_2' => $education->get(1)?->degree_name,
            'specialisation' => $education->get(0)?->specialization,
            'specialisation_2' => $education->get(1)?->specialization,
            'specialisations' => $education
                ->pluck('specialization')
                ->filter(fn ($value) => filled($value))
                ->values()
                ->all(),
            'college' => $education->get(0)?->university_name ?: $education->get(0)?->college_name,
            'additional_education' => $education->get(0)?->additional_qualification,
            'additional_education_2' => $education->get(1)?->additional_qualification,
            'additional_qualifications' => $education
                ->pluck('additional_qualification')
                ->filter(fn ($value) => filled($value))
                ->values()
                ->all(),
            'city_of_education' => $education->get(0)?->education_city,
            'profession' => $employment?->profession,
            'field_of_working' => $employment?->working_field,
            'organisation' => $employment?->organisation_name,
            'professional_city' => $employment?->employment_city,
            'designation' => $employment?->designation,
            'length_of_employment' => $employment?->employment_duration,
            'monthly_income' => $employment?->monthly_income ?? $profile->monthly_income,
            'annual_income' => $employment?->annual_income ?? $profile->annual_income,
            'has_medical_history' => $profile->has_medical_history ? 'Yes' : 'No',
            'personal_medical_history' => $profile->personal_medical_history,
            'current_medical_problems' => $profile->current_medical_problems,
            'medications' => $profile->medications,
            'father_name' => $family?->father_name,
            'father_alive' => $family?->father_status === 'Alive' ? 'Yes' : ($family?->father_status === 'Deceased' ? 'No' : null),
            'father_occupation' => $family?->father_occupation,
            'father_contact' => $family?->father_contact,
            'father_native_place' => $family?->father_native_place,
            'mother_name' => $family?->mother_name,
            'mother_alive' => $family?->mother_status === 'Alive' ? 'Yes' : ($family?->mother_status === 'Deceased' ? 'No' : null),
            'mother_occupation' => $family?->mother_occupation,
            'mother_contact' => $family?->mother_contact,
            'mother_native_place' => $family?->mother_native_place,
            'brothers' => $family?->brothers_count,
            'brothers_married' => $family?->married_brothers_count,
            'sisters' => $family?->sisters_count,
            'sisters_married' => $family?->married_sisters_count,
            'parents_intercaste_marriage' => $family?->parents_intercaste_marriage ? 'Yes' : 'No',
            'parents_different_caste' => $family?->parents_different_caste_details,
            'family_values' => $family?->family_values,
            'family_financial_status' => $family?->family_financial_status,
            'family_annual_income' => $family?->family_annual_income,
            'profile_creator_name' => $profile->profile_creator_name ?: ($metadata['profile_creator_name'] ?? null),
            'profile_creator_relation' => $profile->creator_relation ?: ($metadata['profile_creator_relation'] ?? null),
            'place_of_birth' => $profile->birth_place,
            'time_of_birth' => $profile->birth_time,
            'birth_time_ampm' => $metadata['birth_time_ampm'] ?? null,
            'horoscope_caste' => $metadata['horoscope_caste'] ?? null,
            'horoscope_sub_caste' => $metadata['horoscope_sub_caste'] ?? null,
            'horoscope_dob' => $metadata['horoscope_dob'] ?? null,
        ];
    }

    private const SECTIONS = [
        'personal' => 'full_name gender birth_date profile_creator_relation profile_creator_name height marital_status',
        'family' => 'father_name father_occupation father_native_place mother_name mother_occupation brothers sisters family_financial_status',
        'education-career' => 'education degree college profession field_of_working organisation designation annual_income',
        'religious-community' => 'religion caste sub_caste horoscope_caste horoscope_sub_caste',
        'lifestyle' => 'mother_tongue family_values',
        'location' => 'country state district taluka city',
        'about' => 'about',
        'birth-details' => 'place_of_birth time_of_birth birth_time_ampm',
        'partner-preferences' => 'age_from age_to height_from height_to preferred_religion preferred_caste preferred_sub_caste preferred_education preferred_working_field working_partner expected_income preferred_country preferred_state preferred_city family_type family_values financial_background other_expectations',
    ];

    private const CORE_REQUIRED = ['full_name', 'gender', 'birth_date'];

    public static function calculate(Profile $profile): array
    {
        $profile->loadMissing(['user.preference', 'partnerPreferences']);
        $values = self::profileDetails($profile) + [
            'full_name' => $profile->full_name,
            'gender' => $profile->groomorbride,
            'birth_date' => $profile->birth_date,
            'phone' => $profile->phone ?: $profile->user?->username,
        ];
        // Presentation defaults (e.g. "No" for an unanswered question) are not answers.
        $values['has_medical_history'] = $profile->has_medical_history;
        $values['education'] = $profile->educations->sortBy('id')->first()?->education_level
            ?: $profile->educations->sortBy('id')->first()?->degree_name;
        $metadata = $profile->addresses['metadata'] ?? null;
        if (is_array($metadata)) {
            foreach (['marital_status', 'source_of_information'] as $key) {
                if (array_key_exists($key, $metadata)) $values[$key] = $metadata[$key];
            }
        }
        $preferences = self::presentPreference($profile->user?->preference ?? $profile->partnerPreferences) ?? [];
        $settings = SchemaState::hasTable('mobile_revisions') ? MobilePolicy::current()['settings'] : MobilePolicy::defaults();
        $owner = $profile->user;
        $invalid = [ProfileOptions::errors($values, false), ProfileOptions::errors($preferences, true)];
        $locations = [ProfileOptions::locations($values), ProfileOptions::locations($preferences, true)];
        $groups = [];
        foreach (self::SECTIONS as $section => $keys) {
            $groups[$section] = [];
            $pref = $section === 'partner-preferences';
            $source = $pref ? $preferences : $values;
            foreach (explode(' ', $keys) as $key) {
                $access = ($pref ? 'pref.' : 'field.').$key;
                $item = $settings['items'][$access] ?? [];
                $allowed = !$owner || ($settings['users'][$owner->id][$access]
                    ?? $settings['roles'][$owner->role_id][$access] ?? true);
                $required = (!$pref && in_array($key, self::CORE_REQUIRED, true))
                    || ($item['required'] ?? false);
                if (!$allowed || !($item['enabled'] ?? true) || !($item['visible'] ?? true)
                    || !($item['editable'] ?? true) || !$required
                    || !self::applicable($key, $source)) {
                    continue;
                }
                $part = $pref ? substr($key, 10) : $key;
                $choices = $locations[(int) $pref];
                if (in_array($part, ['state','district','taluka','city'], true)
                    && filled($source[$pref ? 'preferred_country' : 'country'] ?? null)
                    && !$choices[$part] && !isset($invalid[(int) $pref][$key])
                    && ($part === 'state' || !$choices['state'] || filled($source[$pref ? 'preferred_state' : 'state'] ?? null))
                    && ($part !== 'taluka' || filled($source['district'] ?? null) || !$choices['district'])) continue;
                $groups[$section][$key] = !isset($invalid[(int) $pref][$key]) && self::valid($key, $source, $item);
            }
        }

        $policy = $settings['policy'];
        foreach (['photoMain' => 'profile_photo', 'photoFull' => 'full_body_photo', 'photoHalf' => 'half_body_photo'] as $flag => $field) {
            if ($policy[$flag] ?? true) {
                $groups[$flag === 'photoMain' ? 'profile-photo' : 'photos'][$field] = self::file($profile->photoPath($field));
            }
        }
        if ($policy['photoExtra'] ?? false) {
            $groups['photos']['extra'] = collect($profile->photos['additional_photos'] ?? [])->contains(fn ($path) => self::file($path));
        }

        $sections = [];
        $done = $total = 0;
        foreach ($groups as $id => $checks) {
            $count = count(array_filter($checks));
            $size = count($checks);
            $missing = array_keys(array_filter($checks, fn (bool $complete) => !$complete));
            $sections[$id] = [
                'filled' => $count,
                'total' => $size,
                'complete' => $count === $size,
                'missing' => $missing,
            ];
            $done += $count;
            $total += $size;
        }

        return ['percentage' => $total ? intdiv(100 * $done, $total) : 0,
            'filled' => $done, 'total' => $total, 'sections' => $sections];
    }

    private static function applicable(string $key, array $source): bool
    {
        $get = fn ($name) => is_scalar($source[$name] ?? null) ? strtolower(trim((string) $source[$name])) : '';
        return match ($key) {
            'profile_creator_name' => $get('profile_creator_relation') !== 'self',
            'father_contact' => $get('father_alive') === 'yes',
            'mother_contact' => $get('mother_alive') === 'yes',
            'brothers_married' => (int) $get('brothers') > 0,
            'sisters_married' => (int) $get('sisters') > 0,
            'parents_different_caste' => $get('parents_intercaste_marriage') === 'yes',
            'father_occupation' => $get('father_alive') !== 'no',
            'mother_occupation' => $get('mother_alive') !== 'no',
            'sub_caste' => in_array($get('caste'), ['digambar', 'shwetambar'], true),
            'horoscope_sub_caste' => in_array($get('horoscope_caste'), ['digambar', 'shwetambar'], true),
            'preferred_sub_caste' => in_array($get('preferred_caste'), ['digambar', 'shwetambar'], true),
            'preferred_state' => $get('preferred_country') !== 'any',
            'preferred_city' => $get('preferred_country') !== 'any' && $get('preferred_state') !== 'any',
            'preferred_working_field', 'expected_income' => !in_array($get('working_partner'), ['no', 'not working'], true),
            'organisation', 'designation', 'field_of_working', 'professional_city', 'monthly_income', 'annual_income'
                => !in_array($get('profession'), ['student', 'unemployed', 'not working', 'homemaker', 'retired'], true),
            'degree', 'college' => !in_array($get('education'), ['10th', '12th', 'school', 'no formal education'], true),
            default => true,
        };
    }

    public static function valid(string $key, array $source, array $item): bool
    {
        $value = $source[$key] ?? null;
        if (!is_scalar($value)) return false;
        if (is_bool($value)) return $key === 'has_medical_history' || $key === 'working_partner';
        $v = trim((string) $value);
        if (preg_match('/^(?:[\s\p{Z}\p{Cf}]|[-??]|\.)*$/u', $v)
            || preg_match('/^(?:null|undefined|unknown|none|unselected|not applicable|n\/?a|not (?:selected|specified|provided)|\[\s*\]|\{\s*\}|[- ]*(?:please )?(?:select|choose|pick)(?:\b.*)?)$/iu', $v)) return false;
        if (($item['input'] ?? '') === 'number' && !is_numeric($v)) return false;
        if (($item['max'] ?? 0) > 0 && mb_strlen($v) > $item['max']) return false;
        if (($item['input'] ?? '') === 'select' && !empty($item['options'])
            && !in_array($v, array_map('trim', explode(',', $item['options'])), true)) return false;

        return match ($key) {
            'full_name', 'mother_name', 'father_name', 'profile_creator_name', 'reference_name' => (bool) preg_match('/\p{L}/u', $v),
            'marital_status' => in_array($v, ['Unmarried','Divorced','Widowed','Separated'], true),
            'religion' => strcasecmp($v, 'Jain') === 0,
            'preferred_religion' => in_array($v, ['Any','Jain'], true),
            'gender' => in_array(strtolower($v), ['bride', 'groom'], true),
            'birth_date' => self::birthDate($v, strtolower($source['gender'] ?? '') === 'groom' ? 21 : 18),
            'time_of_birth' => (bool) preg_match('/^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/', $v),
            'birth_time_ampm' => in_array(strtoupper($v), ['AM', 'PM'], true),
            'blood_group' => (bool) preg_match('/^(A|B|AB|O)[+-]$/i', $v),
            'phone', 'father_contact', 'mother_contact' => (bool) preg_match('/^\+?\d{10,15}$/', $v) && (int) $v !== 0,
            'brothers_married' => ctype_digit($v) && $v <= $source['brothers'],
            'sisters_married' => ctype_digit($v) && $v <= $source['sisters'],
            'brothers', 'sisters' => ctype_digit($v) && (int) $v <= 20,
            'age_from', 'age_to' => ctype_digit($v) && $v >= 18 && $v <= 100
                && ($key !== 'age_to' || $v >= ($source['age_from'] ?? 0)),
            'height', 'height_from', 'height_to' => self::height($v) !== null
                && ($key !== 'height_to' || self::height($v) >= self::height($source['height_from'] ?? null)),
            'weight' => is_numeric($v) && $v > 0,
            'monthly_income', 'annual_income' => is_numeric($v) && $v >= 0,
            'has_medical_history' => in_array($v, ['0', '1', 'Yes', 'No'], true),
            'expected_income' => !is_numeric($v) || $v >= 0,
            default => true,
        };
    }

    private static function height(mixed $value): ?float
    {
        if (!is_scalar($value)) return null;
        $value = trim((string) $value);
        if (preg_match('/^(\d+)\s*(?:ft|feet|\x27)\s*(?:(\d{1,2})\s*(?:in|inches|")?)?$/i', $value, $parts)) {
            $inches = (int) ($parts[2] ?? 0);
            if ($inches >= 12) return null;
            $value = ($parts[1] * 12 + $inches) * 2.54;
        }
        return is_numeric($value) && $value >= 100 && $value <= 250 ? (float) $value : null;
    }

    private static function birthDate(string $date, int $age): bool
    {
        $parsed = \DateTimeImmutable::createFromFormat('!Y-m-d', $date);
        return $parsed && $parsed->format('Y-m-d') === $date && $date <= today()->subYears($age)->toDateString();
    }

    private static function file(mixed $path): bool
    {
        if (!is_string($path) || !trim($path) || str_contains($path, '..')) return false;
        $path = preg_replace('#^storage/#', '', ltrim(trim($path), '/'));
        if (str_starts_with($path, 'candidate/')) {
            $path = (str_starts_with($path, 'candidate/documents/') ? 'candidate_documents/' : 'candidate_images/').basename($path);
        }
        if (!preg_match('/^[^\x00-\x1f]+$/u', $path) || str_contains($path, '://')) return false;
        return Storage::disk(UploadStorage::source($path))->fileExists($path);
    }
}
