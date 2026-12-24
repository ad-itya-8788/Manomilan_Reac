<?php

namespace App\Http\Controllers\Candidate;

use App\ProfileMelavaRegistration;
use Illuminate\Http\Request;
use Throwable;

class MelavaController extends CandidateController
{
    public function registrations(Request $request)
    {
        try {
            $profile = $this->candidateProfile($request);
            if (! $profile) {
                return response()->json(['success' => true, 'data' => ['registrations' => []]]);
            }

            // Resolve the fallback city once instead of querying employments and
            // educations for every registration in the list.
            $city = data_get($profile->addresses, 'current.city')
                ?: $profile->employments()->value('employment_city')
                ?: $profile->educations()->value('education_city');

            $registrations = ProfileMelavaRegistration::with('campaign')
                ->where('profile_id', $profile->id)
                ->latest()
                ->get()
                ->map(function (ProfileMelavaRegistration $registration) use ($profile, $city) {
                    $registrationFee = (float) ($registration->campaign?->registration_fee ?? 0);
                    $bookletRequired = (bool) $registration->is_booklet_req;
                    $bookletFee = (float) ($registration->campaign?->booklet_fee ?? 0);

                    return [
                        'id' => $registration->id,
                        'registration_id' => $profile->reg_id ?: 'MM-'.$registration->id,
                        'receipt_no' => 'REC/'.now()->format('Y').'/'.$registration->id,
                        'receipt_date' => now()->format('d-m-Y'),
                        'candidate_name' => $profile->full_name,
                        'mobile' => $profile->phone ?: $profile->user?->username,
                        'profile_for' => match (strtolower((string) $profile->groomorbride)) {
                            'groom' => 'Groom',
                            'bride' => 'Bride',
                            default => null,
                        },
                        'city' => $city,
                        'registered_at' => $registration->created_at?->format(DATE_ATOM),
                        'event_name' => $registration->campaign?->title ?: 'Melava event',
                        'event_start_date' => $registration->campaign?->start_date?->format('Y-m-d'),
                        'event_end_date' => $registration->campaign?->end_date?->format('Y-m-d'),
                        'venue' => $registration->campaign?->description,
                        'currency' => $registration->campaign?->currency ?: 'INR',
                        'registration_fee' => $registrationFee,
                        'booklet_required' => $bookletRequired,
                        'booklet_fee' => $bookletRequired ? $bookletFee : 0,
                        'amount' => $registrationFee + ($bookletRequired ? $bookletFee : 0),
                        'payment_status' => $registration->payment_verified ? 'paid' : 'pending',
                        'payment_submitted' => filled($registration->payment_screenshot)
                            || ($bookletRequired && filled($registration->booklet_payment_screenshot)),
                        'receipt_available' => (bool) $registration->payment_verified,
                    ];
                })
                ->values();

            return response()->json([
                'success' => true,
                'data' => ['registrations' => $registrations],
            ]);
        } catch (Throwable $e) {
            // Authorization/validation failures are client errors; without this
            // an admin or signed-out visitor received a 500 instead of a 403.
            $this->rethrowClientError($e);
            report($e);

            return response()->json([
                'success' => false,
                'message' => 'Unable to load your Melava registrations right now.',
            ], 500);
        }
    }
}
