<?php

namespace App\Http\Middleware;

use App\Profile;
use App\Support\MobilePolicy;
use Closure;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class MobileAccess
{
    public function handle(Request $r, Closure $next)
    {
        $cfg = $r->attributes->get("mobile.effective") ?? MobilePolicy::effective($r->user());
        $r->attributes->set('mobile.effective', $cfg);
        $items = $cfg['items'];
        abort_if($cfg['theme']['maintenance'], 503, $cfg['theme']['message']);
        $path = preg_replace('#^api/(v1/mobile/|candidate/)?#', '', $r->route()->uri());
        $method = $r->method();
        abort_if($path==='login' && !($cfg['policy']['login']??true),403,'Mobile login is temporarily unavailable.');
        abort_if(($cfg['restriction']??null)||($cfg['ackRequired']??false),403,'Account access restricted.');
        abort_if(($cfg['policy']['profileRequired']??false)&&!$r->user()?->profile_id&&preg_match('#^(matches|shortlists|interests|saved-searches)#',$path),403,'Create a profile first.');
        $key = match ($method.' '.$path) {
            'GET dashboard' => 'index','GET profile/options' => isset($items['edit-profile']) ? 'edit-profile' : 'preferences','GET profile','GET profile/status' => 'profile',
            'POST profile' => 'edit-profile.create','PUT profile' => 'edit-profile.edit',
            'GET profile/introduction' => 'photos',
            'POST profile/introduction','POST profile/photo','POST profile/body-photos','POST profile/additional-photos' => 'photos.upload',
            'DELETE profile/introduction','DELETE profile/photo','DELETE profile/additional-photos/{index}','DELETE profile/body-photos/{field}' => 'photos.delete',
            'PUT profile/additional-photos/order' => 'photos.reorder',
            'POST profile/documents','DELETE profile/documents/{key}' => 'profile.verification',
            'GET preferences' => 'preferences','PUT preferences','POST preferences' => 'preferences.edit',
            'DELETE matches/{id}/like' => 'shortlists.remove',
            'POST matches/{id}/like' => 'detail.like', 'GET matches/likes', 'GET matches' => 'matches','GET matches/{id}' => 'detail','GET recently-viewed' => 'recently-viewed',
            'GET event-payments','GET melava-registrations','GET active-melavas' => 'event-payments',
            'GET interests','GET interests/sent','GET interests/received','GET interests/unread-count' => 'interests',
            'POST interests' => 'interests.send','DELETE interests/{id}' => 'interests.withdraw',
            'POST interests/{id}/respond' => $r->input('status') === 'accepted' ? 'interests.accept' : 'interests.decline',
            'GET notifications','GET notifications/unread-count' => 'notifications',
            'POST notifications/read-all' => 'notifications.read-all','POST notifications/{id}/read' => 'notifications.read',
            'DELETE notifications/{id}' => 'notifications.delete','GET shortlists' => 'shortlists',
            'PUT shortlists/{id}' => 'shortlists.add','DELETE shortlists/{id}' => 'shortlists.remove',
            'GET saved-searches' => 'saved-searches','POST saved-searches' => 'saved-searches.save','DELETE saved-searches/{id}' => 'saved-searches.delete',
            'POST safety-requests' => 'safety.'.(string) $r->input('type'),
            'POST register' => 'register','POST login' => 'login','PUT change-password' => 'password',
            default => null
        };
        abort_unless($key === 'login' || ($key === 'password' && ! $r->user()?->is_password_changed) || isset($items[$key]), 403, 'This option is no longer available.');
        $public = in_array(explode('.', $key)[0], ['matches', 'detail', 'shortlists', 'interests', 'recently-viewed', 'saved-searches']);
        $blocked = [];
        foreach (MobilePolicy::catalog() as $name => $def) {
            if ($def['kind'] !== 'Fields') {
                continue;
            }
            [$scope,$field] = explode('.', $name);
            if ($scope === 'signup') {
                continue;
            }
            $item = $items[$name] ?? null;
            if (! $item || ($public && ! ($item['public'] ?? true))) {
                $blocked[$field] = true;
            }
            if (($scope === 'field' && $path === 'profile' && $method !== 'GET') || ($scope === 'pref' && $key === 'preferences.edit')) {
                if (! $item || ! ($item['editable'] ?? true)) {
                    abort_if($r->exists($field), 403, 'Field not editable.');

                    continue;
                }
                if ($key === 'edit-profile.create' && ! ($def['critical'] ?? false)) {
                    continue;
                }
                $rules = [($item['required'] ?? false) ? 'required' : 'nullable'];
                if ($item['max'] ?? null) {
                    $rules[] = 'max:'.$item['max'];
                }
                if (($item['input'] ?? '') === 'number') {
                    $rules[] = 'numeric';
                }
                if (($item['input'] ?? '') === 'select') {
                    $rules[] = Rule::in(array_map('trim', explode(',', $item['options'])));
                }
                $r->validate([$field => $rules]);
            }
        }
        if ($key === 'matches' || $key === 'saved-searches.save') {
            $params = $key === 'matches' ? $r->query() : $r->input('filters', []);
            abort_unless(is_array($params), 422);
            abort_if(filled($params['q'] ?? null) && ! isset($items['matches.search']), 403);
            if (! isset($items['index.shuffle']) && $r->has('shuffle_seed')) {
                $r->query->remove('shuffle_seed');
            }
            abort_if(isset($blocked['birth_date']) && (isset($params['age_min'])||isset($params['age_max'])||in_array($params['sort']??'', ['age_asc','age_desc'])),403);
            $advanced = array_diff_key($params, array_flip(['page', 'per_page', 'include_filters', 'feed', 'exclude_ids', 'shuffle_seed', 'q']));
            abort_if(! isset($items['matches.filters']) && ($advanced || filter_var($params['include_filters'] ?? false, FILTER_VALIDATE_BOOL)), 403);
            foreach ($advanced as $k => $v) {
                abort_if(isset($blocked[preg_replace('/_(min|max)$/', '', $k)]), 403);
            }
        }
        if (in_array($key, ['shortlists.add', 'detail.like', 'detail', 'interests.send', 'safety.report'])) {
            $id = match ($key) {
                'interests.send' => $r->input('to_profile_id'),'safety.report' => $r->input('profile_id'),default => $r->route('id')
            };
            if ($id !== null) {
                if (in_array($key, ['detail.like', 'shortlists.add'], true) && $r->user()->profile_id == (int) $id) {
                    return response()->json(['success' => false, 'message' => 'Choose another profile.'], 422);
                }
                abort_unless(is_numeric($id) && $r->user()->profile_id != (int) $id, 404);
                $gender = strtolower((string) ($r->user()->profile?->groomorbride ?: $r->user()->gender));
                $target = Profile::whereKey($id)->where('status', 'active');
                if (in_array($gender, ['bride', 'groom'], true)) {
                    $target->where('groomorbride', $gender === 'groom' ? 'Bride' : 'Groom')->where('birth_date', '<=', now()->subYears($gender === 'groom' ? 18 : 21)->toDateString());
                }
                if (! $target->exists()) {
                    return response()->json(['success' => false, 'message' => 'This profile is no longer available.'], 404);
                }
            }
        }
        if ($key === 'interests') {
            $bucket = match ($path) {
                'interests/sent' => 'sent','interests/received','interests/unread-count' => 'received',default => $r->query('status')
            };
            abort_unless(is_string($bucket) && in_array($bucket, ['sent', 'received', 'accepted', 'pending', 'declined']) && isset($items['interests.'.$bucket]), 403);
        }
        if ($key === 'interests' && $r->filled('q')) {
            abort_unless(isset($items['matches.search']), 403);
        }
        $response = $next($r);
        if (! $response instanceof JsonResponse || ! $response->isSuccessful()) {
            return $response;
        }
        $body = $response->getData(true);
        if (in_array($key, ['login', 'register'])) {
            $body['user'] = array_intersect_key($body['user'] ?? [], array_flip(['id', 'name', 'portal', 'is_password_changed']));
        }
        if (! isset($items['matches'])) {
            $blocked += ['matches_available' => true, 'match_reasons' => true];
        }
        if (! isset($items['interests'])) {
            $blocked += ['interest_id' => true, 'interests_sent' => true];
        }
        if ($key === 'index' && ! isset($items['profile'])) {
            $blocked['profile'] = true;
        }
        if ($public && ($blocked || ! isset($items['detail.reasons']))) {
            $blocked['match_reasons'] = true;
        }
        if (isset($blocked['full_name'])) {
            $blocked += ['first_name' => true, 'actor_name' => true];
        }
        if (isset($blocked['birth_date'])) {
            $blocked['age'] = true;
        }
        if (! isset($items['index.visitors'])) {
            $blocked['profile_views'] = true;
        }
        if (! isset($items['index.completion']) && $key === 'index') {
            $blocked += ['completion' => true, 'profile_completion' => true];
        }
        if (! isset($items['notifications'])) {
            $blocked += ['recent_notifications' => true, 'notifications' => true];
        }
        if (! isset($items['profile.verification'])) {
            $blocked += ['verification_status' => true, 'documents' => true];
        }
        if (! $public && ! isset($items['profile.biography'])) {
            $blocked['about'] = true;
        }
        if (! isset($items['preferences'])) {
            $blocked['preference'] = true;
        }
        if (! isset($items['matches.filters'])) {
            $blocked['filters'] = true;
        }
        if ($public) {
            if (! isset($items['detail.about'])) {
                $blocked['about'] = true;
            }
            if (! isset($items['detail.education'])) {
                $blocked += ['education' => true, 'degree' => true];
            }
            if (! isset($items['detail.lifestyle'])) {
                $blocked += ['religion' => true, 'caste' => true, 'mother_tongue' => true, 'marital_status' => true];
            }
            if (! isset($items['matches'])) {
                $blocked += ['profile' => true, 'matches' => true];
            }
        }
        foreach (['city' => 'cities', 'religion' => 'religions', 'caste' => 'castes', 'education' => 'educations', 'marital_status' => 'marital_statuses'] as $field => $plural) {
            if (isset($blocked[$field])) {
                $blocked[$plural] = true;
            }
        }
        $photos = isset($items[$public || str_starts_with($key, 'notifications') ? 'detail.gallery' : 'photos']);
        $clean = function (array $values) use (&$clean, $blocked, $photos) {
            foreach ($values as $k => $v) {
                if (isset($blocked[$k]) || (! $photos && str_contains((string) $k, 'photo'))) {
                    unset($values[$k]);
                } elseif (is_array($v)) {
                    $values[$k] = $clean($v);
                }
            }

            return $values;
        };
        if (isset($body['data'])) {
            $body['data'] = $clean($body['data']);
        }
        $response->setData($body);
        $response->headers->set('Cache-Control','private, no-store');

        return $response;
    }
}
