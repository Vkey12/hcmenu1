# Hidden Creek menu and gazebo ordering

- `/` is the menu. Opened from a gazebo QR code (`/?g=...`) it also takes orders.
- `/staff.html` is where waiters sign in to see orders, bills, sold-out items and the QR codes.
- `menu.js` holds every dish, drink and price. Change prices there only.

## Setting it up (once)

1. Create a project at supabase.com. Choose the region closest to Kenya.
2. **SQL Editor > New query**: paste all of `supabase/schema.sql` and run it. This also makes the 11 gazebos and their secret codes.
3. **Authentication > Sign In / Providers**: turn off new user sign-ups.
4. **Authentication > Users > Add user**: one per waiter, with a password and "Auto confirm" ticked.
5. Put each waiter on the staff list, in the SQL Editor:

   ```sql
   insert into public.staff (user_id, name)
   select id, 'Amina' from auth.users where email = 'amina@example.com';
   ```

6. In Vercel, **Settings > Environment Variables**, add these from Supabase's API settings, then redeploy:

   | Name | Value |
   |---|---|
   | `SUPABASE_URL` | Project URL |
   | `SUPABASE_PUBLISHABLE_KEY` | publishable (or `anon`) key |
   | `SUPABASE_SECRET_KEY` | secret (or `service_role`) key. Never put this in the code. |

7. Open `/staff.html` on the live address, sign in, and print from the **QR codes** tab.

## Everyday use

- Keep one phone or tablet plugged in with the staff page open and the sound on. A locked phone will not ring.
- When a group pays, press **Paid, close bill** so the next group starts fresh.

## If a gazebo's link gets misused

Give it a new code, then reprint that one QR:

```sql
update public.gazebos set code = id || '-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 10) where name = 'Aqua Vista';
```

To rename a gazebo (its QR code keeps working):

```sql
update public.gazebos set name = 'New name' where name = 'Old name';
```

To remove a waiter, delete their user in Supabase.

## Testing on your own computer

Run `./dev/start.sh` (needs Docker and Node). It prints the links and a test sign-in, and uses a throwaway database.
