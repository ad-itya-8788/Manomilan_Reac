<?php

namespace App\Support;

use Illuminate\Support\Arr;

final class MobilePublicProfile
{
    public static function fromArray(array $profile): array
    {
        return Arr::only($profile, [
            'id', 'liked', 'registration_number', 'profile_id', 'full_name', 'first_name',
            'photo_url', 'gender', 'age', 'height', 'city', 'religion', 'caste',
            'marital_status', 'mother_tongue', 'education', 'degree', 'profession',
            'about', 'verification_status', 'verified', 'full_body_photo_url',
            'half_body_photo_url', 'selfie_photo_url', 'additional_photo_urls',
            'candidate_photo_urls',
        ]);
    }
}
