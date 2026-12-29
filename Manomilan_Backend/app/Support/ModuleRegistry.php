<?php

namespace App\Support;

use App\Application;
use App\Module;
use App\Models\ModulePermission;
use Illuminate\Support\Facades\DB;

final class ModuleRegistry
{
    public static function definitions(): array
    {
        $actions = [
            'profile_management' => ['view', 'export'],
            'user_side_profile' => ['view', 'create', 'edit', 'delete'],
            'admin_side_profile' => ['view', 'create', 'edit', 'delete', 'export', 'approve'],
            'matchmaking_suggestions' => ['view', 'create', 'edit', 'delete'],
            'meetings_schedulers' => [],
            'verified_and_unverified' => ['view', 'approve'],
            'melava_registration' => ['view', 'create', 'edit', 'delete', 'approve'],
            'id_cards' => ['view', 'edit'], 'id_card_generation' => ['view', 'create'],
            'website_registration' => ['view', 'create', 'edit', 'delete', 'approve'],
            'success_stories' => ['view', 'create', 'edit', 'delete'],
            'authentication_security' => ['view', 'edit'],
            'system_configuration' => ['view', 'create', 'edit', 'delete', 'export', 'manage'],
            'reports_data_export' => ['view', 'export'],
            'payments_verification' => ['view', 'create', 'approve', 'export'],
            'software_ticket_module' => ['view', 'create', 'edit', 'delete', 'approve'],
            'admin_dashboard' => ['view'],
        ];
        $result = [];
        foreach (config('module_registry', []) as $name => $definition) {
            $key = $definition['key'];
            $shared = in_array($key, ['profile_management', 'user_side_profile', 'matchmaking_suggestions'], true);
            $result[$key] = [
                'module_key' => $key, 'module_name' => $name,
                'description' => $definition['description'],
                'module_group' => $shared ? 'Candidate portal' : 'Administration',
                'platform' => $shared ? 'BOTH' : 'WEB',
                'available_permissions' => $actions[$key] ?? [],
                'parent_key' => null, 'dependencies' => [],
                'sort_order' => count($result) * 10,
                'route' => $definition['route'] ?? null,
                'frontend_routes' => $definition['frontend_routes'] ?? [],
                'api_prefixes' => $definition['api_prefixes'] ?? [],
                'icon' => $definition['icon'] ?? 'layers',
                'active' => $key !== 'meetings_schedulers',
            ];
        }
        foreach ([
            'website_overview' => ['Website Overview', '/admin/website', '/website-management/overview', ['view']],
            'upcoming_events_settings' => ['Upcoming Events Settings', '/admin/website/upcoming-events', '/website-management/upcoming-events', ['view', 'edit']],
            'downtime_management' => ['Downtime Management', '/admin/website/downtime', '/website-management/downtime', ['view', 'edit']],
            'full_maintenance_mode' => ['Full Maintenance Mode', '/admin/website/maintenance', '/website-management/maintenance', ['view', 'edit']],
            'application_management' => ['Application Management', '/admin/application-management', '/system/application', ['view', 'create', 'edit', 'delete', 'manage']],
            'database_master' => ['Database Master', '/admin/database-master', '/database-master', ['view', 'edit', 'delete']],
        ] as $key => [$name, $route, $api, $available]) {
            $result[$key] = ['module_key' => $key, 'module_name' => $name, 'description' => $name,
                'module_group' => str_starts_with($api, '/website') ? 'Website' : 'Administration',
                'platform' => 'WEB', 'available_permissions' => $available, 'parent_key' => null, 'dependencies' => [],
                'sort_order' => count($result) * 10, 'route' => $route, 'frontend_routes' => [$route], 'api_prefixes' => [$api], 'icon' => 'settings', 'active' => true];
        }
        // Explicit code configuration can add or refine modules without changing grant rows.
        foreach (config('module_registry_overrides', []) as $key => $definition) {
            $result[$key] = array_replace($result[$key] ?? [], $definition, ['module_key' => $key]);
        }
        foreach ($result as $key => $definition) {
            throw_unless(in_array($definition['platform'], ['WEB', 'APP', 'BOTH'], true), \LogicException::class, "Invalid platform: $key");
            throw_if(array_diff($definition['available_permissions'], array_keys(ModulePermission::ACTIONS)), \LogicException::class, "Unsupported action: $key");
            foreach (array_filter([$definition['parent_key'], ...$definition['dependencies']]) as $dependency) {
                throw_unless(isset($result[$dependency]) && $dependency !== $key, \LogicException::class, "Invalid module dependency: $key");
            }
        }
        return $result;
    }

    public static function sync(): array
    {
        return DB::transaction(function () {
            $application = Application::query()->orderBy('id')->lockForUpdate()->first();
            abort_unless($application, 409, 'Configure the existing application before synchronizing modules.');
            $definitions = self::definitions();
            $created = 0; $updated = 0;
            foreach ($definitions as $key => $definition) {
                $module = Module::where('module_key', $key)->first()
                    ?? Module::where('application_id', $application->id)->where('module_name', $definition['module_name'])->whereNull('module_key')->first()
                    ?? new Module();
                $new = ! $module->exists;
                if ($new) { $module->status = $definition['active']; $created++; }
                else { $updated++; }
                unset($definition['active']);
                $module->forceFill($definition + ['application_id' => $application->id, 'registry_synced_at' => now(), 'deprecated_at' => null])->save();
            }
            $deprecated = Module::whereNotIn('module_key', array_keys($definitions))->whereNull('deprecated_at')->update(['deprecated_at' => now()]);
            AccessControl::changed();
            return compact('created', 'updated', 'deprecated');
        });
    }
}
