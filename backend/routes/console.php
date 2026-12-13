<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Schedule::command('albums:purge')->dailyAt('02:30')->withoutOverlapping();
Schedule::command('aspirations:purge')->weeklyOn(0, '03:00')->withoutOverlapping();
