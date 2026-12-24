<?php

namespace App\Support;

use Illuminate\Support\Facades\Schema;

/**
 * Request/process level memoisation for schema introspection.
 *
 * Schema::hasTable()/hasColumn() each issue an information_schema query. Those
 * calls are frequently made inside per-row presenters (profile lists, match
 * feeds, public profiles, report builders) which turns a single page load into
 * dozens of identical introspection round trips.
 *
 * The database schema does not change while a request is being served, so the
 * result can safely be cached for the lifetime of the process. The cache is
 * bounded because it only ever holds a handful of table/column names.
 */
class SchemaState
{
    /** @var array<string, bool> */
    private static array $tables = [];

    /** @var array<string, bool> */
    private static array $columns = [];

    /**
     * Cached column listings per table. One information_schema lookup then
     * membership checks are free for every other column on the same table.
     *
     * @var array<string, array<int, string>>
     */
    private static array $listings = [];

    public static function hasTable(string $table): bool
    {
        if (! array_key_exists($table, self::$tables)) {
            self::$tables[$table] = Schema::hasTable($table);
        }

        return self::$tables[$table];
    }

    public static function hasColumn(string $table, string $column): bool
    {
        $key = $table.'.'.$column;

        if (array_key_exists($key, self::$columns)) {
            return self::$columns[$key];
        }

        if (! array_key_exists($table, self::$listings)) {
            // getColumnListing() returns [] for a missing table, so a separate
            // table-existence probe is not required here.
            self::$listings[$table] = Schema::getColumnListing($table);
        }

        return self::$columns[$key] = in_array($column, self::$listings[$table], true);
    }

    public static function forget(?string $table = null): void
    {
        if ($table === null) {
            self::$tables = [];
            self::$columns = [];
            self::$listings = [];

            return;
        }

        unset(self::$tables[$table], self::$listings[$table]);

        foreach (array_keys(self::$columns) as $key) {
            if (str_starts_with($key, $table.'.')) {
                unset(self::$columns[$key]);
            }
        }
    }
}
