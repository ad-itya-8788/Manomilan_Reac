<?php

namespace App\Support;

use App\Module;
use App\Models\ModulePermission;
use App\Models\User;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

final class AccessControl
{
    public static function platform(?\Illuminate\Http\Request $request = null): string
    {
        $request ??= request();
        // Platform comes from the protected route, never an untrusted header.
        return $request->is('api/v1/mobile/*') ? 'APP' : 'WEB';
    }

    public static function accountAllowed(User $user, string $platform): bool
    {
        return in_array(strtolower(trim((string) $user->status)), ['active', '1'], true)
            && (bool) $user->role?->is_active
            && ! $user->blocked_at
            && ($user->getAttribute($platform === 'APP' ? 'app_access' : 'web_access') ?? true);
    }

    public static function settings(): array
    {
        $defaults = ['sync_seconds' => 30, 'admin_session_minutes' => 480, 'password_min_length' => 6];
        if (! SchemaState::hasTable('system_access_settings')) return $defaults;
        return array_replace($defaults, json_decode(DB::table('system_access_settings')->where('id', 1)->value('settings') ?: '{}', true));
    }

    public static function version(): int
    {
        return SchemaState::hasTable('system_access_settings') ? (int) DB::table('system_access_settings')->where('id', 1)->value('version') : 1;
    }

    public static function changed(?User $user = null): void
    {
        if (SchemaState::hasTable('system_access_settings')) DB::table('system_access_settings')->where('id', 1)->increment('version');
        if ($user && SchemaState::hasColumn('users', 'access_version')) DB::table('users')->where('id', $user->id)->increment('access_version');
        DB::afterCommit(fn () => Cache::forever('mobile.changed', (string) str()->uuid()));
        $user?->clearModulePermissionCache();
    }

    public static function roleIds(User $user): array
    {
        $extra = SchemaState::hasTable('user_roles') ? DB::table('user_roles')->where('user_id', $user->id)->pluck('role_id')->all() : [];
        return array_values(array_unique(array_filter([(int) $user->role_id, ...array_map('intval', $extra)])));
    }

    public static function supported(Module $module): array
    {
        return $module->available_permissions ?? array_keys(ModulePermission::ACTIONS);
    }

    public static function overrides(User $user): array
    {
        return SchemaState::hasTable('user_permission_overrides')
            ? DB::table('user_permission_overrides')->where('user_id', $user->id)->get(['module_id', 'action', 'platform', 'effect'])->map(fn ($row) => (array) $row)->all() : [];
    }

    public static function resolve(User $user, Module $module, string $action, string $platform, ?array $overrides = null, ?array $roleIds = null, array $visiting = []): array
    {
        $deny = fn (string $reason, string $source = 'restricted') => ['allowed' => false, 'source' => $source, 'reason' => $reason];
        if (! self::accountAllowed($user, $platform)) return $deny('Account or platform access is disabled.');
        if (! $module->status || $module->deprecated_at) return $deny('Module is disabled or deprecated.');
        if (! in_array($module->platform ?? 'BOTH', ['BOTH', $platform], true)) return $deny('Module is not available on this platform.');
        if (! in_array($action, self::supported($module), true) || ! isset(ModulePermission::ACTIONS[$action])) return $deny('Action is not supported.');
        if (isset($visiting[$module->module_key])) return $deny('Invalid module dependency.');
        $visiting[$module->module_key] = true;
        foreach (array_filter([$module->parent_key, ...($module->dependencies ?? [])]) as $dependency) {
            $parent = Module::where('module_key', $dependency)->first();
            if (! $parent || ! self::resolve($user, $parent, 'view', $platform, $overrides, $roleIds, $visiting)['allowed']) return $deny('Requires access to '.$dependency.'.');
        }
        $overrides ??= self::overrides($user);
        $matching = array_filter($overrides, fn ($row) => (int) $row['module_id'] === (int) $module->id && $row['action'] === $action && in_array($row['platform'], [$platform, 'BOTH'], true));
        if (collect($matching)->contains('effect', 'deny')) return $deny('Explicitly denied for this user.', 'denied');
        if ($user->isSuperAdmin()) return ['allowed' => true, 'source' => 'system', 'reason' => 'Protected Super Admin role.'];
        if (collect($matching)->contains('effect', 'allow')) return ['allowed' => true, 'source' => 'direct', 'reason' => 'Direct permission grant.'];
        $column = ModulePermission::ACTIONS[$action];
        $granted = ModulePermission::whereIn('role_id', $roleIds ?? self::roleIds($user))
            ->whereHas('role', fn ($q) => $q->where('is_active', true))->where('module_id', $module->id)
            ->where(fn ($q) => $q->where($column, true)->orWhere('can_manage', true))->exists();
        return $granted ? ['allowed' => true, 'source' => 'role', 'reason' => 'Inherited from an active role.'] : $deny('Not granted.', 'none');
    }

    public static function allows(User $user, string $key, string $action, ?string $platform = null): bool
    {
        $module = Module::where('module_key', $key)->first();
        return $module && self::resolve($user, $module, $action, $platform ?? self::platform())['allowed'];
    }

    public static function revokeSessions(User $user): void
    {
        if (SchemaState::hasColumn('users', 'tokens_revoked_at')) DB::table('users')->where('id', $user->id)->update(['tokens_revoked_at' => now()]);
        DB::table('api_token_sessions')->where('user_id', $user->id)->delete();
        if (SchemaState::hasTable('sessions')) DB::table('sessions')->where('user_id', $user->id)->delete();
        if (SchemaState::hasTable('personal_access_tokens')) DB::table('personal_access_tokens')->where('tokenable_id', $user->id)->where('tokenable_type', User::class)->delete();
        if (SchemaState::hasTable('mobile_devices')) DB::table('mobile_devices')->where('user_id', $user->id)->delete();
    }
}
