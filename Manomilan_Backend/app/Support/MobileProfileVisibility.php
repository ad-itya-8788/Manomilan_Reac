<?php

namespace App\Support;

use App\Profile;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;

final class MobileProfileVisibility
{
    public static function mode(Request $request): string
    {
        if (! $request->is('api/v1/mobile/*')) {
            return 'both';
        }

        $config = $request->attributes->get('mobile.effective')
            ?? MobilePolicy::effective($request->user());
        $mode = $config['policy']['candidateVisibility'] ?? 'both';

        return in_array($mode, ['pending', 'verified', 'both'], true) ? $mode : 'both';
    }

    public static function apply(Builder $query, Request $request): Builder
    {
        $mode = self::mode($request);
        $column = $query->getModel()->qualifyColumn('verification_status');

        if ($mode === 'verified') {
            return $query->where($column, 'Completed');
        }

        if ($mode === 'pending') {
            return $query->where(function (Builder $pending) use ($column): void {
                $pending->whereNull($column)->orWhere($column, '!=', 'Completed');
            });
        }

        return $query;
    }

    public static function allows(Profile $profile, Request $request): bool
    {
        return match (self::mode($request)) {
            'verified' => $profile->verification_status === 'Completed',
            'pending' => $profile->verification_status !== 'Completed',
            default => true,
        };
    }
}
