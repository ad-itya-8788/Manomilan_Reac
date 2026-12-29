<?php

namespace App\Services;

use Illuminate\Http\Request;
use ZipArchive;

final class ProfileOptions
{
    private const QUALIFICATIONS = [
        '10th' => ['SSC', 'Class 10'],
        '12th' => ['HSC', 'Class 12'],
        'Diploma' => ['Diploma', 'Polytechnic', 'ITI'],
        'Graduate' => ['BA','BCom','BSc','BBA','BCA','BE','BTech','MBBS','BPharm','BDS','BAMS','BHMS','BArch','BEd','LLB'],
        'Postgraduate' => ['MA','MCom','MSc','MBA','MCA','MTech','ME','LLM','MD','MS','MPharm','MEd','PGDM'],
        'Professional qualification' => ['CA','CS','CMA','CFA','CPA','ACCA'],
        'Doctorate' => ['PhD','DPhil','DBA'],
    ];

    private static function read(string $entry): array
    {
        return once(function () use ($entry) {
            $archive = new ZipArchive();
            if ($archive->open(resource_path('data/locations.zip'), ZipArchive::RDONLY) !== true) {
                throw new \RuntimeException('Location catalogue unavailable.');
            }
            try {
                return json_decode($archive->getFromName($entry), true, 512, JSON_THROW_ON_ERROR);
            } finally {
                $archive->close();
            }
        });
    }

    public static function groups(): array
    {
        return once(fn () => json_decode(file_get_contents(resource_path('data/jain.json')), true, 512, JSON_THROW_ON_ERROR));
    }

    public static function locations(array $values, bool $preference = false): array
    {
        $prefix = $preference ? 'preferred_' : '';
        $country = $values[$prefix.'country'] ?? '';
        $state = $values[$prefix.'state'] ?? '';
        $district = $preference ? '' : ($values['district'] ?? '');
        $countries = self::read('countries');
        $code = $countries[$country] ?? null;
        $regions = $code ? self::read($code) : [];
        $states = array_values(array_filter(array_keys($regions), 'strlen'));
        $region = $regions[$state] ?? [];
        $districts = $region['districts'] ?? [];
        $area = $districts[$district] ?? [];
        $cities = $area['cities'] ?? $region['cities'] ?? [];
        if ($districts && !$district) {
            $cities = array_values(array_unique(array_merge(...array_values(array_column($districts, 'cities')))));
            sort($cities);
        }
        return [
            'country' => array_keys($countries), 'state' => $states,
            'district' => array_keys($districts), 'taluka' => $area['talukas'] ?? [],
            'city' => $cities,
        ];
    }

    public function __invoke(Request $request)
    {
        $input = $request->validate([
            'country' => 'nullable|string|max:255', 'state' => 'nullable|string|max:255',
            'district' => 'nullable|string|max:255',
        ]);
        $data = self::locations($input);
        if ($data['district'] && empty($input['district']) && !$request->boolean('preferences')) {
            $data['city'] = [];
        }
        if (empty($input['country'])) {
            $data['communities'] = self::groups();
            $data['qualifications'] = self::QUALIFICATIONS;
        } else {
            unset($data['country']);
        }
        return response()->json(['data' => $data]);
    }

    public static function errors(array $values, bool $pref): array
    {
        $errors = [];
        $prefix = $pref ? 'preferred_' : '';
        $lists = self::locations($values, $pref);
        foreach ($lists as $key => $options) {
            if ($pref && in_array($key, ['district', 'taluka'])) continue;
            $field = $prefix.$key;
            $value = $values[$field] ?? '';
            if (blank($value) || ($pref && $value === 'Any')) continue;
            if (!in_array($value, $options, true)) {
                $errors[$field] = 'Select a valid '.$key.' for this location.';
            }
        }
        if (!$pref && filled($values['pincode'] ?? null)) {
            $pattern = match ($values['country'] ?? '') {
                'India' => '/^[1-9]\d{5}$/',
                'United States' => '/^\d{5}(?:-\d{4})?$/',
                'Canada' => '/^[ABCEGHJKLMNPRSTVXY]\d[ABCEGHJKLMNPRSTVWXYZ] ?\d[ABCEGHJKLMNPRSTVWXYZ]\d$/i',
                'Australia', 'New Zealand' => '/^\d{4}$/',
                'United Kingdom' => '/^(?:GIR ?0AA|[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2})$/i',
                default => null,
            };
            if ($pattern && !preg_match($pattern, $values['pincode'])) {
                $errors['pincode'] = 'Enter a valid postal code for this country.';
            }
        }
        $groups = self::groups();
        foreach ($pref ? ['preferred_'] : ['', 'horoscope_'] as $group) {
            $caste = $values[$group.'caste'] ?? '';
            $sub = $values[$group.'sub_caste'] ?? '';
            $religion = $values[$prefix.'religion'] ?? '';
            if (filled($caste) && $caste !== 'N/A' && !($pref && $caste === 'Any')
                && (!isset($groups[$caste]) || (filled($religion) && !in_array($religion, ['Jain','Any'], true)))) {
                $errors[$group.'caste'] = 'Select a community for this religion.';
            }
            if (filled($sub) && !in_array($sub, $groups[$caste] ?? [], true) && !($pref && $caste === 'Any' && $sub === 'Any')) {
                $errors[$group.'sub_caste'] = 'Select a sub-caste from the selected community.';
            }
        }
        if (!$pref && isset(self::QUALIFICATIONS[$values['education'] ?? '']) && filled($values['degree'] ?? null)) {
            $degree = strtoupper(trim($values['degree']));
            $known = array_map('strtoupper', array_merge(...array_values(self::QUALIFICATIONS)));
            if (in_array($degree, $known, true) && !in_array($degree, array_map('strtoupper', self::QUALIFICATIONS[$values['education']]), true)) {
                $errors['degree'] = 'Choose a qualification for this education level.';
            }
        }
        return $errors;
    }

    public static function validateChanges(Request $request, $validator, bool $pref): void
    {
        $input = array_intersect_key($validator->getData(), $validator->getRules());
        $user = $request->user();
        $saved = $pref ? ProfileCompletion::presentPreference($user->preference)
            : ($user->profile ? ProfileCompletion::profileDetails($user->profile) : []);
        $values = array_replace($saved ?? [], $input);
        $changed = array_filter($input, fn ($value, $key) => ($saved[$key] ?? null) !== $value, ARRAY_FILTER_USE_BOTH);
        $parents = [
            'degree' => ['education'], 'state' => ['country'], 'district' => ['country','state'],
            'taluka' => ['country','state','district'], 'city' => ['country','state','district'],
            'preferred_state' => ['preferred_country'], 'preferred_city' => ['preferred_country','preferred_state'],
            'caste' => ['religion'], 'sub_caste' => ['religion','caste'],
            'horoscope_sub_caste' => ['horoscope_caste'],
            'preferred_caste' => ['preferred_religion'], 'preferred_sub_caste' => ['preferred_religion','preferred_caste'],
        ];
        foreach (self::errors($values, $pref) as $key => $message) {
            if (array_key_exists($key, $changed) || array_intersect(array_keys($changed), $parents[$key] ?? [])) {
                $validator->errors()->add($key, $message);
            }
        }
        foreach ($input as $key => $value) {
            if (!is_string($value) || !array_key_exists($key, $changed)) continue;
            if (preg_match('/^(?:\s+|[- ]*(?:please )?(?:select|choose)(?:\b.*)?|undefined|null)$/iu', $value)) {
                $validator->errors()->add($key, 'Enter a value or clear this field.');
            }
        }
        if (!$request->is('api/v1/mobile/*')) return;
        if (!$pref && isset($changed['city']) && ($values['country'] ?? '') === 'India' && blank($values['district'] ?? null)) {
            $validator->errors()->add('district', 'Select a district before choosing a city.');
        }
        if (!$pref && filled($changed['caste'] ?? null) && ($values['religion'] ?? '') !== 'Jain') {
            $validator->errors()->add('religion', 'Select Jain before choosing a community.');
        }
        foreach (['full_name','father_name','mother_name','profile_creator_name','height','height_from','height_to',
            'annual_income','birth_date','age_from','age_to','marital_status','religion','preferred_religion'] as $key) {
            if (!filled($input[$key] ?? null)) continue;
            if (!ProfileCompletion::valid($key, $values + ['gender' => $user->profile?->groomorbride], [])) {
                $validator->errors()->add($key, 'Enter a valid '.str_replace('_', ' ', $key).'.');
            }
        }
        foreach (['height','age'] as $range) {
            $from = $range.'_from';
            $to = $range.'_to';
            if (array_key_exists($from, $changed) && filled($values[$to] ?? null) && !ProfileCompletion::valid($to, $values, [])) {
                $validator->errors()->add($to, 'The maximum must be at least the minimum.');
            }
        }
    }
}
