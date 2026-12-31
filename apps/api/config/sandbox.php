<?php

return [
    'cleanup_on_exit' => in_array(env('HWF_PREVIEW'), ['private', 'public-demo'], true),
    'enabled' => env('HWF_SANDBOX', false),
    'batch' => env('HWF_BATCH_VISIT', false),
];
