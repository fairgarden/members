-- Undoes 0006_client_keys.sql. The release before signs in with a secret.
DROP TABLE "members_operations";
--> statement-breakpoint
DROP TABLE "members_client_keys";
