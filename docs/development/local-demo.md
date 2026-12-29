# Private local demonstration

Do not deploy this fixture or publish its credentials. The seeder is opt-in and not registered in DatabaseSeeder.
Use a fresh checkout containing the seeder (after staging, git checkout-index --all --prefix="$DEMO_DIR/" into a new empty directory).
From that checkout:

    python3 scripts/bootstrap-local.py --project-name handwerkflow-demo --db-port 55433
    cd apps/api
    HWF_LOCAL_DEMO=yes php artisan db:seed --class=LocalDemoSeeder

Requires local PostgreSQL on 127.0.0.1:55433, database handwerkflow, log mail and an empty users/companies set.
The automated tests use handwerkflow_test instead. Repeats refuse to modify data. No reset or truncation.
Keep the printed random shared password private; it also unlocks platform@demo.test.
For company accounts use elbe.admin@demo.test, elbe.dispatch1@demo.test or elbe.tech1@demo.test.
Other prefixes: mitte, isar. Dispatchers 1–2 and technicians 1–5. Customers have no accounts.
The generated public intake records have no recoverable tracking links; submit a new request to try tracking.
Stop other app servers on the default ports first. From this checkout use separate terminals:
apps/api: composer dev; apps/web: npm run dev. Check open requests, upcoming workdays in Calendar,
report review, closed requests and role-specific notifications. Never enable outbound SMTP here.
