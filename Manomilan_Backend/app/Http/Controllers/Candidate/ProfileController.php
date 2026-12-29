<?php

namespace App\Http\Controllers\Candidate;

use App\Services\UploadStorage;

use App\DocumentVerification;
use App\Models\CandidateNotification;
use App\ProfileDocument;
use App\Profile;
use App\Http\Requests\Candidate\UpdateProfileRequest;
use App\Http\Requests\Candidate\UploadDocumentsRequest;
use App\Http\Requests\Candidate\UploadPhotoRequest;
use App\Services\CandidateProfileService;
use App\Support\ProfileMediaRules;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Throwable;

class ProfileController extends CandidateController
{
    private const DOCUMENT_COLUMN_MAP = [
        'identificationProof' => 'aadhaar_card',
        'birthDateProof' => 'birth_certificate',
        'addressProof' => 'address_proof',
        'educationProof' => 'education_certificate',
        'professionProof' => 'profession_proof',
        'incomeProof' => 'income_proof',
        'casteCertificate' => 'caste_certificate',
        'medicalFitnessCertificate' => 'medical_fitness_certificate',
    ];

    public function introduction(Request $request)
    {
        $profile = $this->candidate($request)->profile()->first();
        abort_unless($profile, 422, 'Create your profile before adding a video.');
        $disk = Storage::disk('local');
        $folder = 'introductions';
        $prefix = $request->user()->id.'-'.$profile->id.'-';
        $findVideoPath = function () use ($disk, $folder, $prefix): ?string {
            foreach ($disk->files($folder) as $candidatePath) {
                if (str_starts_with(basename($candidatePath), $prefix)) {
                    return $candidatePath;
                }
            }

            return null;
        };
        $path = $findVideoPath();
        if ($request->isMethod('post')) {
            $request->validate(['video' => ProfileMediaRules::videoRules()]);
            $video = $request->file('video');
            $newPath = UploadStorage::store($video, $folder, $prefix);
            if ($path) {
                DB::afterCommit(fn () => $disk->delete($path));
            }
            $path = $newPath;
        } elseif ($request->isMethod('delete')) {
            abort_unless($path, 503);
            DB::afterCommit(fn () => $disk->delete($path));
            $path = null;
        } elseif ($request->boolean('play')) {
            abort_unless($path && $disk->exists($path), 404);
            return response()->file($disk->path($path), [
                'Content-Type' => $disk->mimeType($path),
                'Cache-Control' => 'private, no-store',
                'X-Content-Type-Options' => 'nosniff',
            ]);
        }
        return response()->json(['data' => ['available' => (bool) ($path && $disk->exists($path))]]);
    }

    public function show(Request $request)
    {
        try {
            $user = $this->candidate($request);
            $profile = $this->candidateProfile($request);
            return response()->json([
                'success' => true,
                'data' => [
                    'user' => $this->presentUser($user),
                    'profile' => $profile ? $this->presentOwnProfile($profile, $user) : null,
                ],
            ]);
        } catch (Throwable $e) {
            $this->rethrowClientError($e);
            report($e);

            return response()->json([
                'success' => false,
                'message' => 'Unable to load your profile right now.',
            ], 500);
        }
    }

    public function status(Request $request)
    {
        try {
        $user = $this->candidate($request);
        $profile = $user->profile()->with([
            'user',
            'familyDetails',
            'educations',
            'employments',
            'religionDetails',
            'profileDocuments',
            'partnerPreferences',
        ])->first();
        if ($profile) {
            $profile->calculateCompletionPercentage();
            $profile->refresh();
        }
        $completion = (int) ($profile?->profile_completion ?? 0);

        return response()->json([
            'success' => true,
            'data' => [
                'has_profile' => $profile !== null,
                'profile_completion' => $completion,
                'complete' => $profile !== null && $completion >= 100,
                'gender' => strtolower((string) $profile?->groomorbride),
            ],
        ]);
        } catch (\Throwable $e) {
            if ($e instanceof \Illuminate\Validation\ValidationException
                || $e instanceof \Illuminate\Database\Eloquent\ModelNotFoundException
                || $e instanceof \Illuminate\Auth\AuthenticationException
                || $e instanceof \Illuminate\Auth\Access\AuthorizationException
                || $e instanceof \Symfony\Component\HttpKernel\Exception\HttpExceptionInterface) {
                throw $e;
            }

            report($e);

            return response()->json([
                'success' => false,
                'message' => 'Something went wrong. Please try again later.',
            ], 500);
        }
    }

    public function store(Request $request, CandidateProfileService $profileService)
    {
        $user = $this->candidate($request);

        if ($user->profile_id) {
            return response()->json([
                'success' => false,
                'message' => 'A profile is already linked to your account.',
            ], 422);
        }

        $data = $request->validate([
            'full_name' => ['required', 'string', 'max:255'],
            'gender' => ['required', Rule::in(['groom', 'bride'])],
            'birth_date' => ['required', 'date', 'before:today'],
            'email' => ['nullable', 'email', 'max:255', Rule::unique('users', 'email')->ignore($user->id)],
        ]);

        try {
            $profile = DB::transaction(function () use ($user, $data, $profileService) {
                $profile = $profileService->create($user, $data);

                $user->profile_id = $profile->id;
                if (! empty($data['email'])) {
                    $user->email = $data['email'];
                }
                $user->name = $data['full_name'];
                $user->save();

                $this->refreshCompletion($profile);

                return $profile;
            });

            $profile = Profile::with(['user', 'preference'])->find($profile->id);

            return response()->json([
                'success' => true,
                'message' => 'Profile created successfully.',
                'data' => [
                    'user' => $this->presentUser($user->fresh()),
                    'profile' => $this->presentOwnProfile($profile, $user->fresh()),
                ],
            ], 201);
        } catch (Throwable $e) {
            $this->rethrowClientError($e);
            report($e);

            return response()->json([
                'success' => false,
                'message' => 'Unable to create your profile right now.',
            ], 500);
        }
    }

    public function update(UpdateProfileRequest $request, CandidateProfileService $profileService)
    {
        $user = $this->candidate($request);
        $profile = $this->candidateProfile($request, true);
        $validated = $request->validated();

        try {
            DB::transaction(function () use ($user, $profile, $validated, $profileService) {
                $locked = Profile::lockForUpdate()->find($profile->id);
                $profileService->update($locked, $validated);

                $userChanged = false;
                if (array_key_exists('full_name', $validated)) {
                    $user->name = $validated['full_name'];
                    $userChanged = true;
                }
                if (array_key_exists('email', $validated) && $validated['email']) {
                    $user->email = $validated['email'];
                    $userChanged = true;
                }
                if (array_key_exists('email', $validated) && ! $validated['email']) {
                    $user->email = $user->email ?: $user->username.'@candidate.local';
                }
                if ($userChanged) {
                    $user->save();
                }

                $this->refreshCompletion($locked);
            });

            $freshUser = $user->fresh();
            $freshProfile = Profile::with(['user', 'preference'])->find($profile->id);

            return response()->json([
                'success' => true,
                'message' => 'Profile updated successfully.',
                'data' => [
                    'user' => $this->presentUser($freshUser),
                    'profile' => $this->presentOwnProfile($freshProfile, $freshUser),
                ],
            ]);
        } catch (Throwable $e) {
            $this->rethrowClientError($e);
            report($e);

            return response()->json([
                'success' => false,
                'message' => 'Unable to update your profile right now.',
            ], 500);
        }
    }

    public function uploadPhoto(UploadPhotoRequest $request)
    {
        $user = $this->candidate($request);
        $profile = $this->candidateProfile($request, true);
        $newPath = null;
        $oldPath = null;
        $committed = false;

        try {
            $newPath = UploadStorage::store($request->file('photo'), 'candidate_images');

            DB::transaction(function () use ($profile, $newPath, &$oldPath) {
                $locked = Profile::lockForUpdate()->find($profile->id);
                $oldPath = $locked->photoPath('profile_photo');
                $locked->profile_photo = $newPath;
                $locked->save();

                $this->refreshCompletion($locked);
            });
            $committed = true;
            $this->deleteStoredFile($oldPath);

            $freshProfile = Profile::with(['user', 'preference'])->find($profile->id);

            return response()->json([
                'success' => true,
                'message' => 'Profile photo updated successfully.',
                'data' => [
                    'profile' => $this->presentOwnProfile($freshProfile, $user),
                ],
            ]);
        } catch (Throwable $e) {
            $this->rethrowClientError($e);
            report($e);

            if ($newPath && ! $committed) {
                Storage::disk('public')->delete($newPath);
            }

            return response()->json([
                'success' => false,
                'message' => 'Unable to upload the profile photo right now.',
            ], 500);
        }
    }

    public function deletePhoto(Request $request)
    {
        $user = $this->candidate($request);
        $profile = $this->candidateProfile($request, true);
        $oldPath = null;

        try {
            DB::transaction(function () use ($profile, &$oldPath) {
                $locked = Profile::lockForUpdate()->find($profile->id);
                $oldPath = $locked->photoPath('profile_photo');
                $locked->profile_photo = null;
                $locked->save();

                $this->refreshCompletion($locked);
            });
            $this->deleteStoredFile($oldPath);

            $freshProfile = Profile::with(['user', 'preference'])->find($profile->id);

            return response()->json([
                'success' => true,
                'message' => 'Profile photo removed.',
                'data' => [
                    'profile' => $this->presentOwnProfile($freshProfile, $user),
                ],
            ]);
        } catch (Throwable $e) {
            $this->rethrowClientError($e);
            report($e);

            return response()->json([
                'success' => false,
                'message' => 'Unable to remove the profile photo right now.',
            ], 500);
        }
    }

    public function uploadBodyPhotos(Request $request)
    {
        $validated = $request->validate([
            'full_body_photo' => ProfileMediaRules::imageRules('nullable'),
            'half_body_photo' => ProfileMediaRules::imageRules('nullable'),
            'selfie_photo' => ProfileMediaRules::imageRules('nullable'),
        ]);

        $photoFields = ['full_body_photo', 'half_body_photo', 'selfie_photo'];
        if (! collect($photoFields)->contains(fn (string $field) => $request->hasFile($field))) {
            return response()->json([
                'success' => false,
                'message' => 'Choose at least one photo to upload.',
            ], 422);
        }

        $user = $this->candidate($request);
        $profile = $this->candidateProfile($request, true);
        $stored = [];
        $oldPaths = [];
        $committed = false;

        try {
            foreach ($photoFields as $field) {
                if ($request->hasFile($field)) {
                    $stored[$field] = UploadStorage::store($request->file($field), 'candidate_images');
                }
            }

            DB::transaction(function () use ($profile, $stored, &$oldPaths) {
                $locked = Profile::lockForUpdate()->findOrFail($profile->id);

                foreach ($stored as $field => $path) {
                    $oldPaths[] = $locked->photoPath($field);
                    $locked->{$field} = $path;
                }

                $locked->save();
                $this->refreshCompletion($locked);
            });
            $committed = true;
            foreach ($oldPaths as $path) {
                $this->deleteStoredFile($path);
            }

            $freshProfile = Profile::with(['user', 'preference'])->findOrFail($profile->id);

            return response()->json([
                'success' => true,
                'message' => 'Photos updated successfully.',
                'data' => [
                    'profile' => $this->presentOwnProfile($freshProfile, $user),
                ],
            ]);
        } catch (Throwable $e) {
            $this->rethrowClientError($e);
            if (! $committed) {
                foreach ($stored as $path) {
                    Storage::disk(UploadStorage::source($path))->delete($path);
                }
            }
            report($e);

            return response()->json([
                'success' => false,
                'message' => 'Unable to upload the photos right now.',
            ], 500);
        }
    }

    public function deleteBodyPhoto(Request $request, string $field)
    {
        $allowedFields = ['full_body_photo', 'half_body_photo', 'selfie_photo'];
        if (! in_array($field, $allowedFields, true)) {
            return response()->json([
                'success' => false,
                'message' => 'This photo cannot be removed.',
            ], 422);
        }

        $user = $this->candidate($request);
        $profile = $this->candidateProfile($request, true);
        $oldPath = null;

        try {
            DB::transaction(function () use ($profile, $field, &$oldPath) {
                $locked = Profile::lockForUpdate()->findOrFail($profile->id);
                $oldPath = $locked->photoPath($field);
                $locked->{$field} = null;
                $locked->save();
                $this->refreshCompletion($locked);
            });
            $this->deleteStoredFile($oldPath);

            $freshProfile = Profile::with(['user', 'preference'])->findOrFail($profile->id);

            return response()->json([
                'success' => true,
                'message' => 'Photo removed successfully.',
                'data' => [
                    'profile' => $this->presentOwnProfile($freshProfile, $user),
                ],
            ]);
        } catch (Throwable $e) {
            $this->rethrowClientError($e);
            report($e);

            return response()->json([
                'success' => false,
                'message' => 'Unable to remove the photo right now.',
            ], 500);
        }
    }

    public function uploadAdditionalPhotos(Request $request)
    {
        $mobile = $request->attributes->get('mobile.effective');
        $limit = (int) ($mobile['policy']['photoLimit'] ?? 4);
        $replace = null;
        $oldPath = null;
        if ($request->filled('replace_url')) {
            abort_unless(isset($mobile['items']['photos.delete']), 403);
            $replace = $request->validate([
                'replace_url' => 'required|string|max:2048',
                'photos' => 'required|array|size:1',
                'photos.0' => ProfileMediaRules::imageRules('required'),
            ])['replace_url'];
        }
        $files = $request->file('photos', []);
        $rules = [
            'photos' => ['required', 'array', 'min:1', 'max:4'],
            'photos.*' => ['required', 'file'],
        ];
        foreach ($files as $index => $file) {
            $rules["photos.$index"] = ProfileMediaRules::galleryItemRules($file);
        }
        $request->validate($rules);

        $user = $this->candidate($request);
        $profile = $this->candidateProfile($request, true);
        $stored = [];
        $committed = false;

        try {
            foreach ($request->file('photos', []) as $photo) {
                $stored[] = UploadStorage::store($photo, 'candidate_images');
            }

            DB::transaction(function () use ($profile, $stored, $limit, $replace, &$oldPath) {
                $locked = Profile::lockForUpdate()->findOrFail($profile->id);
                $existing = $this->normalizePathList($locked->getRawOriginal('additional_photos'));

                if ($replace !== null) {
                    // Compare against the locked profile so a stale preview cannot replace a different file.
                    $index = array_search($replace, array_map(fn ($path) => $this->fileUrl($path), $existing), true);
                    if ($index === false || !preg_match('/\.(jpe?g|png|webp)$/i', $existing[$index])) {
                        throw ValidationException::withMessages(['photos' => ['Refresh your photos and try again.']]);
                    }
                    $oldPath = $existing[$index];
                    $existing[$index] = $stored[0];
                    if (in_array($oldPath, $existing, true)) {
                        $oldPath = null;
                    }
                } else {
                    if (count($existing) + count($stored) > $limit) {
                        throw ValidationException::withMessages(['photos' => ["Additional media limit: $limit."]]);
                    }
                    $existing = array_merge($existing, $stored);
                }
                $locked->additional_photos = $existing;
                $locked->save();
                $this->refreshCompletion($locked);
            });
            $committed = true;
            if ($oldPath !== null) {
                $this->deleteStoredFile($oldPath);
            }

            $freshProfile = Profile::with(['user', 'preference'])->findOrFail($profile->id);

            return response()->json([
                'success' => true,
                'message' => 'Additional media uploaded successfully.',
                'data' => [
                    'profile' => $this->presentOwnProfile($freshProfile, $user),
                ],
            ]);
        } catch (Throwable $e) {
            if (! $committed) {
                foreach ($stored as $path) {
                    Storage::disk(UploadStorage::source($path))->delete($path);
                }
            }
            $this->rethrowClientError($e);
            report($e);

            return response()->json([
                'success' => false,
                'message' => 'Unable to upload additional photos right now.',
            ], 500);
        }
    }

    public function deleteAdditionalPhoto(Request $request, int $index)
    {
        $user = $this->candidate($request);
        $profile = $this->candidateProfile($request, true);
        $oldPath = null;

        try {
            DB::transaction(function () use ($profile, $index, &$oldPath) {
                $locked = Profile::lockForUpdate()->findOrFail($profile->id);
                $photos = $this->normalizePathList($locked->getRawOriginal('additional_photos'));

                if (! array_key_exists($index, $photos)) {
                    throw ValidationException::withMessages([
                        'index' => ['This additional media item was not found.'],
                    ]);
                }

                $oldPath = $photos[$index];
                array_splice($photos, $index, 1);
                $locked->additional_photos = $photos ?: null;
                $locked->save();
                $this->refreshCompletion($locked);
            });
            $this->deleteStoredFile($oldPath);

            $freshProfile = Profile::with(['user', 'preference'])->findOrFail($profile->id);

            return response()->json([
                'success' => true,
                'message' => 'Additional photo removed successfully.',
                'data' => [
                    'profile' => $this->presentOwnProfile($freshProfile, $user),
                ],
            ]);
        } catch (Throwable $e) {
            $this->rethrowClientError($e);
            report($e);

            return response()->json([
                'success' => false,
                'message' => 'Unable to remove the additional photo right now.',
            ], 500);
        }
    }

    public function uploadDocuments(UploadDocumentsRequest $request)
    {
        $user = $this->candidate($request);
        $profile = $this->candidateProfile($request, true);
        $stored = [];
        $oldFiles = [];
        $committed = false;

        try {
            foreach (self::DOCUMENT_KEYS as $key) {
                if ($request->hasFile($key)) {
                    $stored[$key] = UploadStorage::store($request->file($key), 'candidate_documents');
                }
            }

            if (! $stored) {
                return response()->json([
                    'success' => false,
                    'message' => 'Choose at least one document to upload.',
                ], 422);
            }

            DB::transaction(function () use ($profile, $stored, &$oldFiles) {
                $locked = Profile::lockForUpdate()->find($profile->id);
                $documents = ProfileDocument::firstOrNew(['profile_id' => $locked->id]);
                foreach ($stored as $key => $path) {
                    $column = self::DOCUMENT_COLUMN_MAP[$key] ?? null;
                    if ($column === null) {
                        continue;
                    }
                    $oldFiles[] = $documents->{$column};
                    $documents->{$column} = $path;
                }

                $documents->save();

                $verification = DocumentVerification::firstOrCreate(['profile_id' => $locked->id]);
                foreach ($stored as $key => $path) {
                    $verification->{$key.'_status'} = 'pending';
                    $verification->{$key.'_remarks'} = null;
                }
                $verification->save();

                $this->refreshCompletion($locked);
            });
            $committed = true;
            foreach ($oldFiles as $path) {
                $this->deleteStoredFile($path);
            }

            $freshProfile = Profile::with(['user', 'preference'])->find($profile->id);
            $this->notifyUser(
                $user,
                'documents_uploaded',
                'Documents submitted for review',
                count($stored).' document(s) were uploaded and are awaiting verification.',
                ['profile_id' => $profile->id]
            );

            return response()->json([
                'success' => true,
                'message' => 'Documents uploaded successfully. Verification is now pending.',
                'data' => [
                    'profile' => $this->presentOwnProfile($freshProfile, $user),
                ],
            ], 201);
        } catch (Throwable $e) {
            $this->rethrowClientError($e);
            report($e);

            if (! $committed) {
                foreach ($stored as $path) {
                    Storage::disk(UploadStorage::source($path))->delete($path);
                }
            }

            return response()->json([
                'success' => false,
                'message' => 'Unable to upload the documents right now.',
            ], 500);
        }
    }

    public function deleteDocument(Request $request, string $key)
    {
        $user = $this->candidate($request);
        $profile = $this->candidateProfile($request, true);

        if (! in_array($key, self::DOCUMENT_KEYS, true)) {
            return response()->json([
                'success' => false,
                'message' => 'Unknown document type.',
            ], 404);
        }

        $oldPath = null;
        try {
            DB::transaction(function () use ($profile, $key, &$oldPath) {
                $locked = Profile::lockForUpdate()->find($profile->id);
                $column = self::DOCUMENT_COLUMN_MAP[$key];
                $documents = ProfileDocument::firstOrNew(['profile_id' => $locked->id]);
                $oldPath = $documents->{$column};
                $documents->{$column} = null;
                $documents->save();

                $verification = DocumentVerification::firstOrCreate(['profile_id' => $locked->id]);
                $verification->{$key.'_status'} = 'pending';
                $verification->{$key.'_remarks'} = null;
                $verification->save();

                $this->refreshCompletion($locked);
            });
            $this->deleteStoredFile($oldPath);

            $freshProfile = Profile::with(['user', 'preference'])->find($profile->id);

            return response()->json([
                'success' => true,
                'message' => 'Document removed.',
                'data' => [
                    'profile' => $this->presentOwnProfile($freshProfile, $user),
                ],
            ]);
        } catch (Throwable $e) {
            $this->rethrowClientError($e);
            report($e);

            return response()->json([
                'success' => false,
                'message' => 'Unable to remove the document right now.',
            ], 500);
        }
    }

    private function refreshCompletion(Profile $profile): void
    {
        try {
            $profile->calculateCompletionPercentage();
        } catch (Throwable $e) {
            $this->rethrowClientError($e);
            report($e);
        }
    }

    private function deleteStoredFile(?string $path): void
    {
        if (! is_string($path) || trim($path) === '') {
            return;
        }

        $path = ltrim(trim($path), '/');

        $path = preg_replace('#^storage/#', '', $path);
        if (str_starts_with($path, 'candidate/')) {
            $legacyPath = substr($path, strlen('candidate/'));
            $directory = str_starts_with($legacyPath, 'documents/')
                ? 'candidate_documents'
                : 'candidate_images';
            UploadStorage::removeUnused([$directory.'/'.basename($legacyPath)]);

            return;
        }

        UploadStorage::removeUnused([$path]);
    }
}
