from pydantic import field_validator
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
    email_from: str = "Devnest <onboarding@resend.dev>"

    # Connexion GitHub (OAuth App). Vides = fonctionnalité désactivée, l'app démarre quand même.
    github_client_id: str = ""
    github_client_secret: str = ""
    # Clé Fernet qui chiffre les tokens GitHub en base (et signe le "state" OAuth)
    github_token_key: str = ""

    # Protège POST /jobs/reminders (appelé par la tâche planifiée)
    jobs_secret: str = ""

    @field_validator("frontend_url")
    @classmethod
    def _clean_frontend_url(cls, value: str) -> str:
        # "https://app.vercel.app/" ne correspond pas à l'origine envoyée par le navigateur
        # ("https://app.vercel.app") : sans ce nettoyage, CORS bloque toutes les requêtes.
        return value.strip().rstrip("/")


settings = Settings()
