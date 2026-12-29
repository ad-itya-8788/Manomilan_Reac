<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\ModulePermission;
use App\Models\User;
use App\Module;
use App\Role;
use App\Support\AccessControl as Access;
use App\Support\AuditLogger;
use App\Support\ModuleRegistry;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;

class SystemAccessController extends Controller
{
    public function __construct(private readonly AuditLogger $audit) {}

    private function result($data, int $status = 200) { return response()->json(['success' => true, 'data' => $data], $status, ['Cache-Control' => 'private, no-store']); }

    public function index(Request $r)
    {
        $modules = Module::orderBy('sort_order')->orderBy('module_name')->get();
        $roles = Role::orderBy('name')->get()->map(fn ($role) => $this->roleData($role));
        return $this->result([
            'application_admin' => $r->user()->isSuperAdmin(), 'roles' => $roles, 'modules' => $modules,
            'statistics' => [
                'total_users' => User::count(), 'active_users' => User::where('status', 'active')->whereNull('blocked_at')->count(),
                'inactive_users' => User::where('status', 'inactive')->whereNull('blocked_at')->count(), 'blocked_users' => User::whereNotNull('blocked_at')->count(),
                'roles' => $roles->count(), 'modules' => $modules->count(),
                'permissions' => $modules->sum(fn ($m) => count(Access::supported($m))),
                'web_modules' => $modules->where('platform', 'WEB')->count(), 'app_modules' => $modules->where('platform', 'APP')->count(), 'shared_modules' => $modules->where('platform', 'BOTH')->count(),
            ],
            'recent_access' => ActivityLog::where(fn ($q) => $q->where('action', 'like', 'role.%')->orWhere('action', 'like', 'user.%')->orWhere('action', 'like', 'access.%')->orWhere('action', 'like', 'module.%'))->latest('id')->limit(8)->get(),
            'recent_activity' => ActivityLog::latest('id')->limit(8)->get(),
            'registry' => ['last_synced_at' => $modules->max('registry_synced_at'), 'pending' => array_values(array_diff(array_keys(ModuleRegistry::definitions()), $modules->pluck('module_key')->all())), 'deprecated' => $modules->whereNotNull('deprecated_at')->count()],
            'version' => Access::version(),
        ]);
    }

    public function myPermissions(Request $r)
    {
        $user = $r->user();
        $platform = Access::platform($r);
        $modules = Module::where('status', true)->orderBy('sort_order')->get()->map(function ($module) use ($user, $platform) {
            $permissions = array_values(array_filter(Access::supported($module), fn ($action) => Access::resolve($user, $module, $action, $platform)['allowed']));
            if (! $permissions) return null;
            return ['id' => $module->id, 'key' => $module->module_key, 'name' => $module->module_name, 'platform' => $module->platform ?? 'BOTH', 'route' => $module->route,
                'routes' => $module->frontend_routes ?: array_filter([$module->route]), 'icon' => $module->icon, 'sort_order' => $module->sort_order,
                'requires_manage' => $module->module_key === 'system_configuration', 'permissions' => $permissions];
        })->filter()->values();
        return $this->result(['role' => $user->role?->name, 'is_super_admin' => $user->isSuperAdmin(), 'modules' => $modules, 'version' => Access::version(), 'sync_seconds' => Access::settings()['sync_seconds']]);
    }

    public function accessVersion() { return $this->result(['version' => Access::version(), 'sync_seconds' => Access::settings()['sync_seconds']]); }

    private function roleData(Role $role): array
    {
        $users = User::where('role_id', $role->id)->orWhereIn('id', DB::table('user_roles')->where('role_id', $role->id)->select('user_id'));
        $grants = $role->modulePermissions()->with('module')->get();
        return $role->toArray() + ['is_protected' => $role->isProtectedSystemRole(), 'users_count' => $users->count(),
            'module_permissions_count' => $grants->sum(fn ($g) => collect(Access::supported($g->module))->filter(fn ($action) => $g->{ModulePermission::ACTIONS[$action]} || $g->can_manage)->count()),
            'accessible_modules' => $grants->filter(fn ($g) => collect(ModulePermission::ACTIONS)->contains(fn ($col) => (bool) $g->{$col}))->count(),
            'platforms' => $grants->filter(fn ($g) => collect(ModulePermission::ACTIONS)->contains(fn ($col) => (bool) $g->{$col}))->pluck('module.platform')->unique()->values()];
    }

    private function roleEditable(Request $r, Role $role): void
    {
        abort_if($role->isProtectedSystemRole(), 403, 'Critical system roles are protected.');
        if ($r->user()->isSuperAdmin()) return;
        abort_if(in_array((int) $role->id, Access::roleIds($r->user()), true), 403, 'You cannot edit your own assigned roles.');
        foreach ($role->modulePermissions()->with('module')->get() as $grant) {
            foreach (Access::supported($grant->module) as $action) {
                if ($grant->{ModulePermission::ACTIONS[$action]} || $grant->can_manage) $this->delegable($r, $grant->module, $action, $grant->module->platform ?? 'BOTH');
            }
        }
    }

    private function delegable(Request $r, Module $module, string $action, string $platform): void
    {
        abort_unless(in_array($action, Access::supported($module), true), 422, 'Unsupported action for '.$module->module_name.'.');
        abort_unless($platform === 'BOTH' ? ($module->platform ?? 'BOTH') === 'BOTH' : in_array($module->platform ?? 'BOTH', [$platform, 'BOTH'], true), 422, 'Permission platform does not match the module.');
        if ($r->user()->isSuperAdmin()) return;
        foreach ($platform === 'BOTH' ? ['WEB', 'APP'] : [$platform] as $target) {
            abort_unless(Access::resolve($r->user(), $module, $action, $target)['allowed'], 403, 'You cannot assign access beyond your own permissions.');
        }
    }

    private function roleInput(Request $r, ?Role $role = null): array
    {
        $data = $r->validate(['name' => ['required', 'string', 'max:120', Rule::unique('roles', 'name')->ignore($role?->id)], 'description' => 'nullable|string|max:2000',
            'user_type' => ['sometimes', 'required', 'string', 'max:255', Rule::unique('roles', 'user_type')->ignore($role?->id)],
            'candidate_portal' => 'sometimes|boolean', 'is_active' => 'sometimes|boolean']);
        abort_if(preg_replace('/[^a-z]/', '', strtolower($data['name'])) === 'superadmin' || ($data['user_type'] ?? '') === '00', 422, 'The Super Admin identity is reserved.');
        if ($role) unset($data['candidate_portal']);
        return $data;
    }

    public function storeRole(Request $r)
    {
        $data = $this->roleInput($r);
        $role = DB::transaction(function () use ($r, $data) {
            $role = Role::create($data + ['user_type' => 'custom_'.str()->uuid(), 'is_active' => true, 'candidate_portal' => false]);
            $this->audit->log($r->user(), 'role.created', 'system_configuration', 'Role', $role->id, null, [], $role->toArray());
            Access::changed(); return $role;
        });
        return $this->result($this->roleData($role), 201);
    }

    public function duplicateRole(Request $r, Role $role)
    {
        $this->roleEditable($r, $role); $data = $this->roleInput($r);
        $copy = DB::transaction(function () use ($r, $role, $data) {
            $copy = Role::create($data + ['user_type' => 'custom_'.str()->uuid(), 'candidate_portal' => $role->candidate_portal, 'is_active' => $role->is_active]);
            foreach ($role->modulePermissions()->get() as $grant) $copy->modulePermissions()->create($grant->only(['module_id', ...array_values(ModulePermission::ACTIONS)]));
            $this->audit->log($r->user(), 'role.duplicated', 'system_configuration', 'Role', $copy->id, null, ['source_role_id' => $role->id], $copy->toArray());
            Access::changed(); return $copy;
        });
        return $this->result($this->roleData($copy), 201);
    }

    public function updateRole(Request $r, Role $role)
    {
        $this->roleEditable($r, $role);
        // PATCH callers may send only a status change.
        $r->mergeIfMissing(['name' => $role->name]);
        $data = $this->roleInput($r, $role);
        DB::transaction(function () use ($r, $role, $data) {
            $old = $role->toArray(); $role->fill($data)->save();
            $this->audit->log($r->user(), 'role.updated', 'system_configuration', 'Role', $role->id, null, $old, $role->toArray()); Access::changed();
        });
        return $this->result($this->roleData($role));
    }

    public function showRole(Request $r, Role $role)
    {
        return $this->result($this->roleData($role) + ['users' => User::where('role_id', $role->id)->orWhereIn('id', DB::table('user_roles')->where('role_id', $role->id)->select('user_id'))->select('id', 'name', 'email', 'status')->limit(100)->get()]);
    }

    public function deleteRole(Request $r, Role $role)
    {
        $this->roleEditable($r, $role);
        DB::transaction(function () use ($r, $role) {
            Role::whereKey($role->id)->lockForUpdate()->first();
            abort_if($this->roleData($role)['users_count'] > 0, 409, 'Reassign all users before deleting this role.');
            $old = $this->roleData($role); $role->delete();
            $this->audit->log($r->user(), 'role.deleted', 'system_configuration', 'Role', $role->id, null, $old, []); Access::changed();
        });
        return $this->result(null);
    }

    public function showRolePermissions(Request $r, Role $role)
    {
        $grants = $role->modulePermissions()->get()->keyBy('module_id');
        $modules = Module::orderBy('sort_order')->get()->filter(fn ($m) => ! $role->candidate_portal || $m->isCandidatePortalModule())->map(function ($m) use ($r, $grants) {
            $grant = $grants->get($m->id);
            return $m->toArray() + ['permissions' => collect(Access::supported($m))->map(fn ($action) => ['key' => $action, 'permission_key' => $action,
                'granted' => (bool) ($grant?->{ModulePermission::ACTIONS[$action]} ?? false),
                'assignable' => $r->user()->isSuperAdmin() || collect($m->platform === 'BOTH' ? ['WEB', 'APP'] : [$m->platform ?? 'WEB'])->every(fn ($p) => Access::resolve($r->user(), $m, $action, $p)['allowed']),
                'platform' => $m->platform ?? 'BOTH'])->values()];
        })->values();
        return $this->result(['role' => $this->roleData($role), 'modules' => $modules, 'last_updated_at' => $role->updated_at]);
    }

    public function updateRolePermissions(Request $r, Role $role)
    {
        $this->roleEditable($r, $role);
        $data = $r->validate(['permissions' => 'present|array', 'permissions.*.module_id' => 'required|integer|distinct|exists:modules,id', 'permissions.*.actions' => 'present|array', 'permissions.*.actions.*' => ['string', Rule::in(array_keys(ModulePermission::ACTIONS))]]);
        foreach ($data['permissions'] as $row) {
            $module = Module::findOrFail($row['module_id']);
            abort_if($role->candidate_portal && ! $module->isCandidatePortalModule(), 422, 'Candidate roles can only receive candidate portal permissions.');
            foreach ($row['actions'] as $action) $this->delegable($r, $module, $action, $module->platform ?? 'BOTH');
        }
        DB::transaction(function () use ($r, $role, $data) {
            $old = $role->modulePermissions()->get()->toArray();
            // Updating listed modules preserves unlisted and deprecated historical grants.
            foreach ($data['permissions'] as $row) {
                $values = array_fill_keys(array_values(ModulePermission::ACTIONS), false);
                foreach ($row['actions'] as $action) $values[ModulePermission::ACTIONS[$action]] = true;
                $role->modulePermissions()->updateOrCreate(['module_id' => $row['module_id']], $values);
            }
            $this->audit->log($r->user(), 'role.permissions_updated', 'system_configuration', 'Role', $role->id, null, ['permissions' => $old], $data); Access::changed();
        });
        return $this->result(null);
    }

    public function syncModules(Request $r)
    {
        abort_unless($r->user()->isSuperAdmin(), 403, 'Only a Super Admin can synchronize the registry.');
        $result = ModuleRegistry::sync();
        $this->audit->log($r->user(), 'module.registry_synced', 'system_configuration', 'ModuleRegistry', null, null, [], $result);
        return $this->result($result);
    }
    public function storeModule() { abort(405, 'Modules are registered in code. Use registry synchronization.'); }
    public function deleteModule() { abort(405, 'Module history is retained. Disable the module instead.'); }
    public function showModule(Request $r, Module $module) { return $this->result($module); }
    public function updateModule(Request $r, Module $module)
    {
        abort_unless($r->user()->isSuperAdmin(), 403, 'Only a Super Admin can change module availability.');
        $data = $r->validate(['status' => 'required|boolean']);
        abort_if(in_array($module->module_key, ['system_configuration', 'authentication_security'], true) && ! $data['status'], 422, 'Critical access-management modules cannot be disabled.');
        abort_if($module->deprecated_at && $data['status'], 422, 'Restore the module in the code registry before enabling it.');
        DB::transaction(function () use ($r, $module, $data) {
            $old = ['status' => $module->status]; $module->update($data);
            $this->audit->log($r->user(), 'module.availability_updated', $module->module_key, 'Module', $module->id, null, $old, $data); Access::changed();
        });
        return $this->result($module);
    }

    public function storeUser(Request $r)
    {
        $data = $r->validate([
            'name' => 'required|string|max:255',
            'email' => 'required|email|max:255|unique:users,email|unique:users,username',
            'username' => 'required|string|max:255|unique:users,username|unique:users,email',
            'role_id' => 'required|integer|exists:roles,id',
            'web_access' => 'required|boolean', 'app_access' => 'required|boolean',
        ]);
        return DB::transaction(function () use ($r, $data) {
            $role = Role::lockForUpdate()->findOrFail($data['role_id']);
            $this->roleEditable($r, $role);
            abort_unless($role->is_active, 422, 'Select an active role.');
            $temporary = bin2hex(random_bytes(max(12, (int) ceil(Access::settings()['password_min_length'] / 2))));
            $user = new User();
            $user->forceFill($data + ['user_type' => $role->user_type, 'password' => $temporary,
                'status' => 'active', 'is_password_changed' => false])->save();
            $this->audit->log($r->user(), 'user.created', 'system_configuration', 'User', $user->id, null, [], $data);
            Access::changed($user);
            return $this->result(['id' => $user->id, 'temporary_password' => $temporary], 201);
        });
    }

    public function users(Request $r, ?User $user = null)
    {
        if ($user) return $this->result($this->userData($user));
        $f = $r->validate(['q' => 'nullable|string|max:120', 'role_id' => 'nullable|integer', 'status' => 'nullable|in:active,inactive,blocked', 'platform' => 'nullable|in:WEB,APP,BOTH', 'sort' => 'nullable|in:name,email,created_at,last_login_at', 'direction' => 'nullable|in:asc,desc', 'per_page' => 'nullable|integer|min:1|max:100']);
        $query = User::query()->when($f['q'] ?? '', fn ($q, $v) => $q->where(fn ($s) => $s->where('name', 'like', "%$v%")->orWhere('email', 'like', "%$v%")->orWhere('username', 'like', "%$v%")))
            ->when($f['role_id'] ?? null, fn ($q, $id) => $q->where(fn ($s) => $s->where('role_id', $id)->orWhereIn('id', DB::table('user_roles')->where('role_id', $id)->select('user_id'))))
            ->when($f['status'] ?? null, fn ($q, $status) => $status === 'blocked' ? $q->whereNotNull('blocked_at') : $q->where('status', $status)->whereNull('blocked_at'));
        if (in_array($f['platform'] ?? '', ['WEB', 'BOTH'])) $query->where('web_access', true);
        if (in_array($f['platform'] ?? '', ['APP', 'BOTH'])) $query->where('app_access', true);
        return $this->result($query->orderBy($f['sort'] ?? 'name', $f['direction'] ?? 'asc')->orderBy('id')->paginate($f['per_page'] ?? 25)->through(fn ($u) => $this->userData($u)));
    }

    private function userData(User $user): array
    {
        return $user->only(['id', 'name', 'email', 'username', 'role_id', 'user_type', 'status', 'web_access', 'app_access', 'blocked_at', 'last_login_at', 'created_at', 'access_version']) + [
            'role' => $user->role, 'roles' => Role::whereIn('id', Access::roleIds($user))->get(['id', 'name', 'is_active']),
            'is_protected' => $user->role?->isProtectedSystemRole() ?? false, 'portal' => $user->portal(),
            'photo_url' => ($photo = $user->profile?->photoPath('profile_photo')) ? (str_starts_with($photo, 'https://') || str_starts_with($photo, 'http://') ? $photo : url(\Illuminate\Support\Facades\Storage::disk('public')->url($photo))) : null,
        ];
    }

    private function userEditable(Request $r, User $user): void
    {
        abort_if((int) $r->user()->id === (int) $user->id, 403, 'Use your account settings to edit your own account.');
        abort_if($user->role?->isProtectedSystemRole(), 403, 'Critical administrator accounts are protected.');
        if (! $r->user()->isSuperAdmin()) {
            foreach (Role::whereIn('id', Access::roleIds($user))->get() as $role) $this->roleEditable($r, $role);
            foreach (Access::overrides($user) as $override) if ($override['effect'] === 'allow') $this->delegable($r, Module::findOrFail($override['module_id']), $override['action'], $override['platform']);
        }
    }

    public function updateUser(Request $r, User $user)
    {
        $this->userEditable($r, $user);
        $data = $r->validate(['name' => 'sometimes|required|string|max:255', 'email' => ['sometimes', 'required', 'email', 'max:255', Rule::unique('users', 'email')->ignore($user->id)],
            'username' => ['sometimes', 'required', 'string', 'max:255', Rule::unique('users', 'username')->ignore($user->id)], 'status' => 'sometimes|in:active,inactive', 'web_access' => 'sometimes|boolean', 'app_access' => 'sometimes|boolean', 'blocked' => 'sometimes|boolean']);
        DB::transaction(function () use ($r, $user, $data) {
            $old = $this->userData($user);
            if (array_key_exists('blocked', $data)) { $user->blocked_at = $data['blocked'] ? now() : null; unset($data['blocked']); }
            $user->forceFill($data)->save();
            if ($user->blocked_at || $user->status !== 'active') Access::revokeSessions($user);
            $this->audit->log($r->user(), 'user.updated', 'system_configuration', 'User', $user->id, null, $old, $this->userData($user)); Access::changed($user);
        });
        return $this->result($this->userData($user));
    }

    public function assignUserRole(Request $r, User $user)
    {
        $this->userEditable($r, $user);
        $data = $r->validate(['role_id' => 'required|integer|exists:roles,id', 'role_ids' => 'sometimes|array|max:20', 'role_ids.*' => 'integer|distinct|exists:roles,id']);
        $ids = array_values(array_unique([(int) $data['role_id'], ...($data['role_ids'] ?? [])]));
        DB::transaction(function () use ($r, $user, $ids, $data) {
        $roles = Role::whereIn('id', $ids)->lockForUpdate()->get();
        foreach ($roles as $role) { $this->roleEditable($r, $role); abort_unless($role->is_active, 422, 'Inactive roles cannot be assigned.'); }
        abort_if($roles->map(fn ($role) => (bool) ($role->candidate_portal || strtolower($role->name) === 'candidate'))->unique()->count() !== 1, 422, 'Candidate and administrator roles cannot be mixed.');
            $old = Access::roleIds($user); $primary = $roles->firstWhere('id', $data['role_id']);
            $user->role_id = $primary->id; $user->user_type = $primary->user_type; $user->save();
            $user->additionalRoles()->sync(array_values(array_diff($ids, [$primary->id])));
            $user->unsetRelation('role');
            $this->audit->log($r->user(), 'user.roles_updated', 'system_configuration', 'User', $user->id, null, ['role_ids' => $old], ['role_ids' => $ids]); Access::changed($user);
        });
        return $this->result($this->userData($user));
    }

    private function validatedOverrides(Request $r): array
    {
        $data = $r->validate(['overrides' => 'present|array|max:1000', 'overrides.*.module_id' => 'required|integer|exists:modules,id', 'overrides.*.action' => ['required', Rule::in(array_keys(ModulePermission::ACTIONS))], 'overrides.*.platform' => 'required|in:WEB,APP,BOTH', 'overrides.*.effect' => 'required|in:allow,deny']);
        $keys = [];
        foreach ($data['overrides'] as $row) {
            $key = $row['module_id'].'|'.$row['action'].'|'.$row['platform']; abort_if(isset($keys[$key]), 422, 'Duplicate permission override.'); $keys[$key] = true;
            $this->delegable($r, Module::findOrFail($row['module_id']), $row['action'], $row['platform']);
        }
        return $data['overrides'];
    }

    public function userAccess(Request $r, User $user)
    {
        $overrides = $r->isMethod('post') ? $this->validatedOverrides($r) : Access::overrides($user);
        $modules = Module::orderBy('sort_order')->get()->map(function ($module) use ($user, $overrides) {
            $platforms = $module->platform === 'BOTH' ? ['WEB', 'APP'] : [$module->platform ?? 'WEB'];
            return $module->toArray() + ['access' => collect($platforms)->mapWithKeys(fn ($p) => [$p => collect(Access::supported($module))->mapWithKeys(fn ($action) => [$action => Access::resolve($user, $module, $action, $p, $overrides) + ['inherited' => Access::resolve($user, $module, $action, $p, [])['allowed']]])])];
        });
        return $this->result(['user' => $this->userData($user), 'overrides' => $overrides, 'modules' => $modules, 'preview' => $r->isMethod('post')]);
    }

    public function updateUserAccess(Request $r, User $user)
    {
        $this->userEditable($r, $user); $overrides = $this->validatedOverrides($r);
        // Replacing overrides must not remove a restriction outside the actor's authority.
        foreach (Access::overrides($user) as $row) $this->delegable($r, Module::findOrFail($row['module_id']), $row['action'], $row['platform']);
        DB::transaction(function () use ($r, $user, $overrides) {
            $old = Access::overrides($user);
            DB::table('user_permission_overrides')->where('user_id', $user->id)->delete();
            foreach ($overrides as $row) DB::table('user_permission_overrides')->insert($row + ['user_id' => $user->id, 'assigned_by' => $r->user()->id, 'created_at' => now(), 'updated_at' => now()]);
            $this->audit->log($r->user(), 'user.access_updated', 'system_configuration', 'User', $user->id, null, ['overrides' => $old], ['overrides' => $overrides]); Access::changed($user);
        });
        return $this->result(null);
    }

    public function revokeSessions(Request $r, User $user)
    {
        $this->userEditable($r, $user);
        DB::transaction(function () use ($r, $user) { Access::revokeSessions($user); Access::changed($user); $this->audit->log($r->user(), 'user.sessions_revoked', 'system_configuration', 'User', $user->id); });
        return $this->result(null);
    }

    public function resetPassword(Request $r, User $user)
    {
        $this->userEditable($r, $user);
        $r->validate(['administrator_password' => 'required|string']);
        abort_unless(Hash::check($r->input('administrator_password'), $r->user()->password), 403, 'Administrator password confirmation failed.');
        $temporary = bin2hex(random_bytes(max(12, (int) ceil(Access::settings()['password_min_length'] / 2))));
        DB::transaction(function () use ($r, $user, $temporary) {
            $user->password = $temporary; $user->is_password_changed = false; $user->save(); Access::revokeSessions($user); Access::changed($user);
            $this->audit->log($r->user(), 'user.password_reset', 'authentication_security', 'User', $user->id, null, [], ['must_change_password' => true]);
        });
        return $this->result(['temporary_password' => $temporary, 'message' => 'Shown once. Share securely; the member must change it at next sign-in.']);
    }

    public function bulkUsers(Request $r)
    {
        $data = $r->validate(['user_ids' => 'required|array|min:1|max:100', 'user_ids.*' => 'integer|distinct|exists:users,id', 'action' => 'required|in:activate,deactivate,revoke_sessions']);
        $users = User::whereIn('id', $data['user_ids'])->get(); foreach ($users as $user) $this->userEditable($r, $user);
        DB::transaction(function () use ($r, $users, $data) {
            foreach ($users as $user) {
                $old = ['status' => $user->status];
                if ($data['action'] !== 'revoke_sessions') { $user->status = $data['action'] === 'activate' ? 'active' : 'inactive'; $user->save(); }
                if ($data['action'] !== 'activate') Access::revokeSessions($user);
                $this->audit->log($r->user(), 'user.bulk_'.$data['action'], 'system_configuration', 'User', $user->id, null, $old, ['status' => $user->status]);
            }
            Access::changed();
        });
        return $this->result(['updated' => $users->count()]);
    }

    public function security(Request $r)
    {
        if ($r->isMethod('get')) return $this->result(Access::settings());
        abort_unless($r->user()->isSuperAdmin(), 403, 'Only a Super Admin can update security settings.');
        $data = $r->validate(['sync_seconds' => 'required|integer|min:15|max:60', 'admin_session_minutes' => 'required|integer|min:5|max:480', 'password_min_length' => 'required|integer|min:6|max:64']);
        DB::transaction(function () use ($r, $data) {
            $old = Access::settings(); DB::table('system_access_settings')->where('id', 1)->update(['settings' => json_encode($data), 'updated_by' => $r->user()->id, 'updated_at' => now()]);
            $this->audit->log($r->user(), 'access.security_updated', 'system_configuration', 'SecuritySettings', 1, null, $old, $data); Access::changed();
        });
        return $this->result(Access::settings());
    }

    public function auditLogs(Request $r)
    {
        $f = $r->validate(['q' => 'nullable|string|max:120', 'action' => 'nullable|string|max:100', 'module_id' => 'nullable|integer', 'actor_id' => 'nullable|integer', 'user_id' => 'nullable|integer', 'role_id' => 'nullable|integer', 'platform' => 'nullable|in:WEB,APP,BOTH', 'from' => 'nullable|date', 'to' => 'nullable|date|after_or_equal:from', 'page' => 'nullable|integer|min:1']);
        $q = ActivityLog::query()->when($f['q'] ?? '', fn ($q, $v) => $q->where(fn ($s) => $s->where('user_name_snapshot', 'like', "%$v%")->orWhere('action', 'like', "%$v%")));
        foreach (['action', 'module_id', 'platform'] as $key) if (! empty($f[$key])) $q->where($key, $f[$key]);
        if (! empty($f['actor_id'])) $q->where('user_id', $f['actor_id']);
        foreach (['user_id' => 'User', 'role_id' => 'Role'] as $key => $type) if (! empty($f[$key])) $q->where('entity_type', $type)->where('entity_id', (string) $f[$key]);
        if (! empty($f['from'])) $q->whereDate('created_at', '>=', $f['from']);
        if (! empty($f['to'])) $q->whereDate('created_at', '<=', $f['to']);
        return response()->json(['success' => true, 'data' => $q->latest('id')->paginate(25), 'filters' => ['actions' => ActivityLog::distinct()->orderBy('action')->pluck('action')]]);
    }
}
