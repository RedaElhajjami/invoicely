// Partie du mode de compte utilisable côté serveur (sans React) : la clé et le script du <head>.

export const MODE_KEY = "invoicely:mode";

/** Lu dans <head> avant l'affichage : pose <html data-mode> depuis localStorage. */
export const MODE_SCRIPT = `try{var m=localStorage.getItem("${MODE_KEY}");if(m==="student"||m==="team"||m==="freelancer")document.documentElement.dataset.mode=m}catch(e){}`;
