<?php

namespace App\Rules;

use Closure;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Support\Facades\Storage;

class ApplicationMediaUrl implements ValidationRule
{
    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        if (!is_string($value)) {
            $fail('Enter a valid media URL.');
            return;
        }
        if (str_starts_with($value, 'https://')) {
            return;
        }

        // Local development uploads can use HTTP; external URLs still require HTTPS.
        $prefix = url(Storage::disk('public')->url('application-media')).'/';
        $name = str_starts_with($value, $prefix) ? substr($value, strlen($prefix)) : '';
        if (preg_match('/^[a-zA-Z0-9]{40}\.[a-z0-9]{2,5}$/D', $name)
            && Storage::disk('public')->exists('application-media/'.$name)) {
            return;
        }

        $fail('Use an HTTPS URL or upload a file from this application.');
    }
}
