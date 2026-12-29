<?php

return ['cleanup_on_exit' => env('HWF_PREVIEW') === 'private', 'enabled' => env('HWF_SANDBOX', false), 'batch' => env('HWF_BATCH_VISIT', false)];
