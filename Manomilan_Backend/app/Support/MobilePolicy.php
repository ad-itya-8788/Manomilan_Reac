<?php

namespace App\Support;

use App\Models\User;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

final class MobilePolicy
{
    // Candidates can undo their own matchmaking actions without general delete rights.
    public static function undoPermission(User $user, ?string $platform = null): string
    {
        return $user->hasModulePermission('matchmaking_suggestions', 'edit', $platform)
            ? 'edit' : 'delete';
    }

    public static function catalog(): array
    {
        $items = [];
        foreach ([
            'index' => 'Home:home-outline', 'matches' => 'Matches:search-outline', 'interests' => 'Interests:heart-outline', 'profile' => 'Profile:person-outline',
            'detail' => 'Profile details:person-outline', 'edit-profile' => 'Edit profile:create-outline', 'preferences' => 'Partner preferences:heart-outline', 'photos' => 'Manage photos:images-outline', 'shortlists' => 'My Likes:heart-outline', 'recently-viewed' => 'Recently viewed:eye-outline', 'notifications' => 'Notifications:notifications-outline', 'event-payments' => 'Event payments:wallet-outline', 'settings' => 'Settings:settings-outline', 'safety' => 'Privacy & safety:shield-checkmark-outline', 'password' => 'Change password:lock-closed-outline', 'saved-searches' => 'Saved searches:bookmarks-outline', 'register' => 'Create account:person-add-outline', 'support' => 'Contact support:help-circle-outline',
        ] as $key => $pair) {
            [$label,$icon] = explode(':', $pair);
            $items[$key] = ['quick' => in_array($key, ['matches', 'interests', 'recently-viewed', 'shortlists']), 'menu' => in_array($key, ['edit-profile', 'preferences', 'photos', 'shortlists', 'recently-viewed', 'event-payments', 'notifications', 'safety', 'settings', 'password']), 'kind' => 'Screens', 'label' => $label, 'icon' => $icon, 'order' => count($items) * 10, 'nav' => true, 'tab' => in_array($key, ['index', 'profile', 'matches', 'interests'])];
        }
        foreach ([
            'index' => 'greeting completion visitors quick announcement recommendations newest verified shuffle',
            'matches' => 'search filters grid swipe', 'detail' => 'gallery about education lifestyle share reasons like',
            'interests' => 'send accept decline withdraw received sent accepted pending declined', 'shortlists' => 'add remove',
            'notifications' => 'read read-all delete open visits likes requests acceptances verification announcements events push', 'edit-profile' => 'create edit', 'preferences' => 'edit',
            'photos' => 'upload delete reorder', 'safety' => 'feedback report deletion', 'saved-searches' => 'save delete',
            'settings' => 'language appearance terms privacy about', 'support' => 'whatsapp email', 'profile' => 'verification biography',
        ] as $parent => $keys) {
            foreach (explode(' ', $keys) as $i => $name) {
                $items[$parent.'.'.$name] = ['parent' => $parent, 'kind' => in_array($parent, ['index', 'detail']) ? 'Sections' : 'Actions', 'label' => ['recommendations' => 'Recommended', 'newest' => 'Recently joined', 'verified' => 'Verified profiles', 'send' => 'Send Interest', 'add' => 'Like profile', 'withdraw' => 'Withdraw', 'read-all' => 'Mark all as read'][$name] ?? ucfirst(str_replace('-', ' ', $name)), 'order' => $i * 10];
            }
        }
        $items['shortlists.remove']['label'] = 'Unlike';
        foreach (['field' => 'full_name birth_date gender profile_creator_relation profile_creator_name height marital_status mother_tongue religion caste sub_caste about education degree college profession field_of_working organisation designation annual_income country state district taluka city father_name father_occupation father_native_place mother_name mother_occupation brothers sisters family_values family_financial_status place_of_birth time_of_birth birth_time_ampm horoscope_caste horoscope_sub_caste',
            'pref' => 'age_from age_to height_from height_to preferred_religion preferred_caste preferred_sub_caste preferred_education preferred_working_field working_partner expected_income preferred_country preferred_state preferred_city family_type family_values financial_background other_expectations',
            'signup' => 'name birth_date phone email password password_confirmation gender'] as $group => $keys) {
            foreach (explode(' ', $keys) as $i => $name) {
                $items[$group.'.'.$name] = ['kind' => 'Fields', 'order' => $i * 10, 'label' => ucfirst(str_replace('_', ' ', $name)), 'critical' => $group === 'signup' || in_array($name, ['full_name', 'birth_date', 'gender'])];
            }
        }

        return $items;
    }

    public static function defaults(): array
    {
        return ['entries' => [], 'policy' => [
            'termsContent' => '', 'privacyContent' => '',
            'photoPrompt' => true, 'photoDismiss' => true, 'photoReminder' => 'launch',
            'photoMain' => true, 'photoFull' => true, 'photoHalf' => true, 'photoExtra' => false,
            'photoLimit' => 4, 'photoTitle' => '', 'photoDescription' => '',
            'successTitle' => 'Thanks!', 'successDescription' => 'Your response has been submitted successfully.',
            'successButton' => 'OK', 'successEffect' => 'balloons',
            'melavaSuccess' => 'Your Melava registration has been received.',
            'paymentSuccess' => 'Payment verified.', 'pushSuccess' => 'Notifications enabled.',
            'login' => true, 'font' => 'Poppins', 'profileRequired' => false, 'candidateVisibility' => 'both'], 'items' => [], 'roles' => [], 'users' => [], 'theme' => ['name' => 'Aaryans Manomilan', 'logo' => '', 'welcome' => 'Find Your Life Partner', 'login' => 'Welcome back', 'announcement' => '', 'whatsapp' => '917030932526', 'email' => config('mobile.support_email') ?: '', 'maintenance' => false, 'message' => 'We are updating the app. Please try again shortly.', 'dark' => false, 'radius' => 15,
            'light' => ['button' => '#880E4F', 'brand' => '#880E4F', 'accent' => '#A60946', 'bg' => '#FFF8F5', 'ink' => '#30121F', 'card' => '#FFFFFF', 'muted' => '#78666E', 'pink' => '#FBE5E9', 'line' => '#EBDDE2'],
            'night' => ['button' => '#ffa6cc', 'brand' => '#ffa6cc', 'accent' => '#ff98be', 'bg' => '#1c1118', 'ink' => '#fff7f5', 'card' => '#2b1c25', 'muted' => '#d8bdca', 'pink' => '#492338', 'line' => '#563747']]];
    }

    public static function current(): array
    {
        $id = DB::table('mobile_revisions')->max('id');
        $settings = Cache::remember("mobile.revision.$id", 600, fn () => json_decode(DB::table('mobile_revisions')->where('id', $id)->value('settings'), true));

        return ['version' => $id, 'settings' => array_replace_recursive(self::defaults(), $settings ?? [])];
    }

    public static function validate(array $input): array
    {
        // Older snapshots may contain URL settings; legal pages now use content.
        unset($input['policy']['termsUrl'], $input['policy']['privacyUrl']);
        $catalog = self::catalog();
        $theme = self::defaults()['theme'];
        MobilePrograms::validate($input);
        $rules = ['entries' => 'array', 'policy' => 'array', 'items' => 'array', 'roles' => 'array', 'users' => 'array', 'theme' => 'array:'.implode(',', array_keys($theme)),
            'theme.logo' => 'nullable|url:https|max:500', 'theme.email' => 'nullable|email|max:160', 'theme.whatsapp' => ['nullable', 'regex:/^[1-9][0-9]{7,14}$/'], 'theme.maintenance' => 'boolean', 'theme.dark' => 'boolean', 'theme.radius' => 'integer|min:0|max:36',
            'items.*' => 'array:quick,menu,bottom,condition,label,icon,order,enabled,visible,nav,description,placeholder,help,required,editable,public,input,options,default,max',
            'items.*.condition' => 'nullable|in:all,with-profile,without-profile,verified,unverified,bride,groom',
            'items.*.order' => 'integer|min:0|max:9999', 'items.*.icon' => ['nullable', Rule::in(array_column($catalog, 'icon'))],
            'items.*.input' => 'nullable|in:text,number,select,multiline', 'items.*.max' => 'nullable|integer|min:1|max:5000'];
        foreach (['label', 'description', 'placeholder', 'help', 'default', 'options'] as $k) {
            $rules["items.*.$k"] = 'nullable|string|max:500';
        }
        foreach (['quick', 'menu', 'bottom', 'enabled', 'visible', 'nav', 'required', 'editable', 'public'] as $k) {
            $rules["items.*.$k"] = 'boolean';
        }
        foreach (['name', 'login', 'welcome', 'message', 'announcement'] as $k) {
            $rules["theme.$k"] = 'nullable|string|max:500';
        }
        foreach (['light', 'night'] as $mode) {
            $rules["theme.$mode"] = 'array:'.implode(',', array_keys($theme[$mode]));
            $rules["theme.$mode.*"] = ['regex:/^#[a-fA-F0-9]{6}$/'];
        }
        foreach (['roles' => 'roles', 'users' => 'users'] as $group => $table) {
            $rules["$group.*"] = 'array';
            $rules["$group.*.*"] = 'boolean';
            abort_unless(is_array($input[$group] ?? []), 422, 'Invalid permissions.');
            $ids = array_keys($input[$group] ?? []);
            abort_if($ids && DB::table($table)->whereIn('id', $ids)->count() !== count($ids), 422, 'Invalid role or user.');
            foreach ($input[$group] ?? [] as $map) {
                abort_if(! is_array($map) || array_diff_key($map, $catalog), 422, 'Unknown permission.');
            }
        }
        abort_if(! is_array($input['items'] ?? []) || array_diff_key($input['items'] ?? [], $catalog), 422, 'Unknown setting.');
        $v = validator($input, $rules)->validate();
        foreach ($v['theme'] ?? [] as $key => $val) {
            if (is_null($val)) {
                $v['theme'][$key] = $theme[$key];
            }
        }
        foreach ($v['items'] ?? [] as $key => $item) {
            if ($catalog[$key]['critical'] ?? false) {
                abort_if(array_diff_key($item, array_flip(['label', 'placeholder', 'help', 'order', 'public'])), 422, 'Protected field.');
            }
            abort_if(($item['input'] ?? '') === 'select' && ! filled($item['options'] ?? null), 422, 'Dropdown options are required.');
        }

        return array_replace_recursive(self::defaults(), $v);
    }

    public static function effective(?User $user, ?array $revision = null, ?string $platform = null): array
    {
        $revision ??= self::current();
        $s = $revision['settings'];
        $items = [];
        $active = $user && $user->portal() === 'candidate' && $user->role?->is_active && AccessControl::accountAllowed($user, $platform ?? AccessControl::platform());
        foreach (self::catalog() as $key => $base) {
            $parent = $base['parent'] ?? null;
            $item = array_replace($base, array_filter($s['items'][$key] ?? [], fn ($v) => $v !== null));
            if (in_array($key, ['shortlists', 'shortlists.add', 'shortlists.remove'], true)
                && in_array($item['label'], ['Shortlisted', 'Shortlist', 'Remove'], true)) {
                $item['label'] = $base['label'];
            }
            $root = explode('.', $key)[0];
            $public = in_array($root, ['register', 'signup', 'support']);
            $module = in_array($root, ['matches', 'detail', 'interests', 'recently-viewed', 'saved-searches', 'shortlists']) ? 'matchmaking_suggestions' : 'user_side_profile';
            $op = match ($key) {
                'detail.like','interests.send','edit-profile.create','saved-searches.save','photos.upload','safety.report','safety.feedback','safety.deletion' => 'create',
                'interests.withdraw','shortlists.remove' => $active ? self::undoPermission($user, $platform) : 'delete',
                'notifications.delete','photos.delete','saved-searches.delete' => 'delete',
                'interests.accept','interests.decline','shortlists.add','notifications.read','notifications.read-all','preferences.edit','edit-profile.edit','photos.reorder' => 'edit',
                default => 'view'
            };
            $grant = $public || ($active && $user->hasModulePermission($module, $op, $platform));
            if ($active && ! ($base['critical'] ?? false)) {
                $grant = $grant && ($s['users'][$user->id][$key] ?? $s['roles'][$user->role_id][$key] ?? true);
            }
            if (in_array($key, ['edit-profile', 'photos', 'profile.verification'], true) && ! isset($items['profile'])) {
                continue;
            }
            if (in_array($key, ['shortlists.add', 'interests.send', 'safety.report', 'saved-searches'], true) && ! isset($items['matches'])) {
                continue;
            }
            if (in_array($key, ['detail.share', 'detail.reasons'], true) && ! isset($items['detail'])) {
                continue;
            }
            if ($active && $base['kind'] === 'Screens' && ! MobilePrograms::matches($user, $item['condition'] ?? 'all')) {
                continue;
            }
            if (! $grant || ! ($item['enabled'] ?? true) || ! ($item['visible'] ?? true) || ($parent && ! isset($items[$parent])) || ($key === 'detail' && ! isset($items['matches']))) {
                continue;
            }
            $items[$key] = $item;
        }
        if (! isset($items['field.about']) || ! ($items['field.about']['public'] ?? true)) {
            unset($items['detail.about']);
        }
        if (! isset($items['edit-profile.edit'])) {
            unset($items['edit-profile'],$items['edit-profile.create']);
        }
        if (! isset($items['matches.filters'])) {
            unset($items['index.verified'],$items['index.newest'],$items['saved-searches'],$items['saved-searches.save'],$items['saved-searches.delete']);
        }
        if (! isset($items['matches'])) {
            unset($items['index.recommendations'],$items['index.newest'],$items['index.verified']);
        }
        if (! isset($items['field.birth_date']) || ! ($items['field.birth_date']['public'] ?? true)) {
            unset($items['field.birth_date']['default']);
        }
        // Keep contact permissions separate from the disabled maintenance navigation.
        $showWhatsApp = isset($items['support.whatsapp']);
        $showEmail = isset($items['support.email']);
        if ($s['theme']['maintenance']) {
            $items = [];
        }
        $needsProfile = $active && ($s['policy']['profileRequired'] ?? false) && ! $user->profile_id;
        $matchingNeedsProfile = $needsProfile && isset($items['matches']);
        if ($needsProfile) {
            foreach (array_keys($items) as $k) {
                if (preg_match('/^(matches|detail|interests|shortlists|saved-searches|recently-viewed|index\.(recommendations|newest|verified|shuffle))/', $k)) {
                    unset($items[$k]);
                }
            }
        }
        $navigation = [];
        foreach (['tabs', 'quick', 'menu'] as $where) {
            $keys = ['index', 'matches', 'interests', 'profile'];
            if ($where !== 'tabs') {
                $keys = ['matches', 'interests', 'edit-profile', 'preferences', 'photos', 'shortlists', 'recently-viewed', 'event-payments', 'notifications', 'safety', 'settings', 'password'];
            }
            $visible = array_values(array_filter($keys, fn ($key) => isset($items[$key]) && $items[$key]['nav'] && ($where === 'tabs' ? ($items[$key]['bottom'] ?? true) : $items[$key][$where])));
            usort($visible, fn ($a, $b) => $items[$a]['order'] <=> $items[$b]['order']);
            $navigation[$where] = $visible;
        }
        $data = ['navigation' => $navigation, 'items' => $items, 'theme' => $s['theme'], 'blocked' => $user && ! $active];
        if (! $showWhatsApp) {
            unset($data['theme']['whatsapp']);
        }
        if (! $showEmail) {
            unset($data['theme']['email']);
        } elseif ($s['theme']['maintenance'] && blank($data['theme']['email'] ?? null)) {
            $data['theme']['email'] = config('mobile.support_email') ?: 'aaryansmanomilan@gmail.com';
        }
        if (! isset($items['index.announcement'])) {
            unset($data['theme']['announcement']);
        }
        $data['policy'] = $s['policy'] ?? [];
        if ($matchingNeedsProfile) {
            $data['matchingNeedsProfile'] = true;
        }
        unset($data['policy']['cohorts']);
        if (! $user) {
            unset(
                $data['policy']['candidateVisibility'],
                $data['policy']['profileRequired'],
                $data['policy']['sessionMinutes'],
            );
        }
        $data['entries'] = [];
        $data['restriction'] = null;
        if ($active && ! $s['theme']['maintenance'] && ! empty($s['entries'])) {
            [$data['entries'],$data['restriction']] = MobilePrograms::resolve($user, $s['entries'], $items, $s['policy']['cohorts'] ?? []);
            if ($data['restriction']) {
                $data['entries'] = array_values(array_filter($data['entries'], fn ($e) => $e['kind'] === 'Warnings' && ($e['severity'] ?? null) === $data['restriction']));
                $data['items'] = [];
                $data['navigation'] = ['tabs' => [], 'menu' => [], 'quick' => []];
            }
        }
        $data['ackRequired'] = collect($data['entries'])->contains(fn ($e) => ($e['ack'] ?? false) && ! $e['acknowledged']);
        $data['version'] = hash('sha256', json_encode($data));

        return $data;
    }
}
