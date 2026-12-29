<?php

namespace App\Http\Requests\Candidate;

use App\Support\ProfileMediaRules;
use Illuminate\Foundation\Http\FormRequest;

class UploadPhotoRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null && ! $this->user()->isAdmin();
    }

    public function rules(): array
    {
        return [
            'photo' => ProfileMediaRules::imageRules(),
        ];
    }
}
