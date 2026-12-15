from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    frontend_url: str = "http://localhost:3000"
    supabase_url: str
    supabase_anon_key: str  # clé "publishable" (sb_publishable_...)
    # clé "secret" (sb_secret_...) : contourne RLS, backend uniquement
    supabase_service_role_key: str

    # Stripe (mode test). Vides = paiement désactivé, l'app démarre quand même.
    stripe_secret_key: str = ""
    stripe_webhook_secret: str = ""

    # Emails (Resend). Vide = les emails sont affichés dans les logs au lieu d'être envoyés.
    resend_api_key: str = ""
    email_from: str = "Invoicely <onboarding@resend.dev>"

    # Protège POST /jobs/reminders (appelé par la tâche planifiée)
    jobs_secret: str = ""


settings = Settings()
