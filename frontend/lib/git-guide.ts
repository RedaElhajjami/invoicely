/**
 * Guide Git et GitHub : les commandes de tous les jours et les « je me suis trompé ».
 * Les commandes sont les mêmes dans les deux langues ; seules les explications changent.
 */
import type { Locale } from "@/lib/i18n/config";

type Text = Record<Locale, string>;

export type GitCommand = {
  kind: "command";
  cmd: string;
  text: Text;
  /** À lire avant de lancer : la commande efface ou réécrit quelque chose. */
  warn?: Text;
};

export type GitRecipe = {
  kind: "recipe";
  /** La situation, comme on se la dit dans sa tête. */
  question: Text;
  steps: { cmd?: string; text: Text }[];
  warn?: Text;
};

export type GitChapter = {
  id: string;
  title: Text;
  intro: Text;
  items: (GitCommand | GitRecipe)[];
};

const c = (cmd: string, fr: string, en: string, warn?: Text): GitCommand => ({
  kind: "command",
  cmd,
  text: { fr, en },
  warn,
});

const step = (fr: string, en: string, cmd?: string) => ({ cmd, text: { fr, en } });

export const GIT_CHAPTERS: GitChapter[] = [
  {
    id: "setup",
    title: { fr: "Configurer Git", en: "Set up Git" },
    intro: {
      fr: "À faire une seule fois sur un nouvel ordinateur. Ce nom et cet email apparaissent sur chacun de vos commits.",
      en: "Do this once on a new computer. This name and email appear on every commit you make.",
    },
    items: [
      c('git config --global user.name "Prénom Nom"', "Votre nom, tel qu'il apparaîtra dans l'historique.", "Your name, as it will appear in the history."),
      c(
        'git config --global user.email "vous@exemple.com"',
        "Utilisez le même email que sur GitHub pour que vos commits soient reliés à votre profil.",
        "Use the same email as on GitHub so your commits are linked to your profile.",
      ),
      c("git config --global init.defaultBranch main", "Les nouveaux dépôts commencent sur main, comme sur GitHub.", "New repositories start on main, like on GitHub."),
      c("git config --list", "Affiche la configuration actuelle pour vérifier.", "Shows the current configuration so you can check it."),
      c(
        'ssh-keygen -t ed25519 -C "vous@exemple.com"',
        "Crée une clé SSH. Collez ensuite le contenu du fichier .pub dans GitHub, Settings, SSH and GPG keys : plus besoin de mot de passe pour pousser.",
        "Creates an SSH key. Then paste the content of the .pub file into GitHub, Settings, SSH and GPG keys: no more password when you push.",
      ),
    ],
  },
  {
    id: "start",
    title: { fr: "Démarrer un projet", en: "Start a project" },
    intro: {
      fr: "Deux cas : vous partez d'un dossier sur votre ordinateur, ou le projet existe déjà sur GitHub.",
      en: "Two cases: you start from a folder on your computer, or the project already exists on GitHub.",
    },
    items: [
      c("git clone https://github.com/utilisateur/projet.git", "Télécharge un projet de GitHub avec tout son historique, dans un nouveau dossier.", "Downloads a GitHub project with its whole history into a new folder."),
      c("git init", "Transforme le dossier actuel en dépôt Git.", "Turns the current folder into a Git repository."),
      c(
        "git remote add origin https://github.com/utilisateur/projet.git",
        "Relie votre dépôt local à un dépôt vide créé sur GitHub. « origin » est le nom habituel de ce lien.",
        "Links your local repository to an empty repository created on GitHub. “origin” is the usual name for this link.",
      ),
      c("git remote -v", "Montre à quelle adresse GitHub votre dépôt est relié.", "Shows which GitHub address your repository is linked to."),
      c(
        "git push -u origin main",
        "Premier envoi de la branche main. Le -u retient le lien : ensuite, un simple git push suffit.",
        "First push of the main branch. The -u remembers the link: after that, a plain git push is enough.",
      ),
    ],
  },
  {
    id: "daily",
    title: { fr: "Le quotidien", en: "Every day" },
    intro: {
      fr: "Le cycle de base : modifier, ajouter, commiter, pousser. Et récupérer le travail des autres.",
      en: "The basic cycle: change, add, commit, push. And get what others have done.",
    },
    items: [
      c("git status", "La commande à lancer tout le temps : ce qui a changé, ce qui est prêt à être commité, sur quelle branche vous êtes.", "The command to run all the time: what changed, what is ready to commit, and which branch you're on."),
      c("git add index.html", "Prépare un fichier pour le prochain commit.", "Stages one file for the next commit."),
      c("git add .", "Prépare tous les fichiers modifiés du dossier.", "Stages every changed file in the folder."),
      c(
        'git commit -m "Ajoute la page de connexion"',
        "Enregistre une version avec un message. Un bon message dit ce que fait le changement, pas comment.",
        "Saves a version with a message. A good message says what the change does, not how.",
      ),
      c("git push", "Envoie vos commits sur GitHub.", "Sends your commits to GitHub."),
      c("git pull", "Récupère les commits des autres et les ajoute à votre branche. À faire avant de commencer à travailler.", "Gets other people's commits and adds them to your branch. Do it before you start working."),
      c("git diff", "Montre les lignes modifiées qui ne sont pas encore ajoutées.", "Shows changed lines that are not staged yet."),
      c("git diff --staged", "Montre ce qui partira dans le prochain commit.", "Shows what will go into the next commit."),
    ],
  },
  {
    id: "branches",
    title: { fr: "Les branches", en: "Branches" },
    intro: {
      fr: "Une branche par fonctionnalité : main reste propre et vous pouvez essayer sans rien casser.",
      en: "One branch per feature: main stays clean and you can experiment without breaking anything.",
    },
    items: [
      c("git branch", "Liste vos branches. Celle avec une étoile est la branche actuelle.", "Lists your branches. The one with a star is the current branch."),
      c("git switch -c feature/connexion", "Crée une nouvelle branche et va dessus.", "Creates a new branch and switches to it."),
      c("git switch main", "Change de branche. Commitez ou mettez de côté vos changements avant.", "Switches branch. Commit or stash your changes first."),
      c("git push -u origin feature/connexion", "Envoie une nouvelle branche sur GitHub, pour ouvrir une pull request.", "Pushes a new branch to GitHub so you can open a pull request."),
      c("git merge feature/connexion", "Ajoute le travail d'une branche dans la branche actuelle.", "Brings a branch's work into the current branch."),
      c("git branch -d feature/connexion", "Supprime une branche déjà fusionnée.", "Deletes a branch that has already been merged."),
      c("git fetch --prune", "Met à jour la liste des branches de GitHub et oublie celles qui y ont été supprimées.", "Updates the list of GitHub branches and forgets the ones deleted there."),
    ],
  },
  {
    id: "history",
    title: { fr: "Lire l'historique", en: "Read the history" },
    intro: {
      fr: "Retrouver qui a changé quoi, et quand.",
      en: "Find out who changed what, and when.",
    },
    items: [
      c("git log --oneline --graph", "L'historique, un commit par ligne, avec le dessin des branches. q pour quitter.", "The history, one commit per line, with the branches drawn. Press q to quit."),
      c("git show a1b2c3d", "Le détail d'un commit : message, auteur et lignes changées. Les 7 premiers caractères du code suffisent.", "A commit in detail: message, author and changed lines. The first 7 characters of its id are enough."),
      c("git log -p index.html", "Tous les changements d'un fichier, du plus récent au plus ancien.", "Every change to one file, newest first."),
      c("git blame index.html", "Pour chaque ligne : le dernier commit et la personne qui l'a écrite.", "For each line: the last commit and the person who wrote it."),
    ],
  },
  {
    id: "stash",
    title: { fr: "Mettre de côté", en: "Put work aside" },
    intro: {
      fr: "Vous devez changer de branche mais votre travail n'est pas prêt à être commité.",
      en: "You need to switch branches but your work isn't ready to commit.",
    },
    items: [
      c("git stash", "Range vos changements en cours et remet le dossier propre.", "Puts your current changes away and leaves the folder clean."),
      c("git stash pop", "Remet les changements rangés et les retire de la réserve.", "Brings the stashed changes back and removes them from the stash."),
      c("git stash list", "Liste ce qui est mis de côté.", "Lists what is stashed."),
    ],
  },
  {
    id: "github",
    title: { fr: "Travailler à plusieurs sur GitHub", en: "Working together on GitHub" },
    intro: {
      fr: "En équipe ou pour un projet de cours : chacun travaille sur sa branche, puis propose ses changements avec une pull request.",
      en: "In a team or for a class project: everyone works on their own branch, then proposes changes with a pull request.",
    },
    items: [
      {
        kind: "recipe",
        question: { fr: "Proposer une modification avec une pull request", en: "Propose a change with a pull request" },
        steps: [
          step("Partir de la dernière version de main.", "Start from the latest main.", "git switch main && git pull"),
          step("Créer sa branche.", "Create your branch.", "git switch -c feature/inscription"),
          step("Travailler, puis commiter.", "Work, then commit.", 'git add . && git commit -m "Ajoute le formulaire d\'inscription"'),
          step("Envoyer la branche.", "Push the branch.", "git push -u origin feature/inscription"),
          step(
            "Sur GitHub, cliquer sur « Compare & pull request », décrire le changement et demander une revue.",
            "On GitHub, click “Compare & pull request”, describe the change and request a review.",
          ),
        ],
      },
      {
        kind: "recipe",
        question: { fr: "Contribuer à un projet qui n'est pas à moi (fork)", en: "Contribute to a project I don't own (fork)" },
        steps: [
          step("Sur GitHub, cliquer sur « Fork » : une copie du projet est créée sur votre compte.", "On GitHub, click “Fork”: a copy of the project is created on your account."),
          step("Cloner votre copie.", "Clone your copy.", "git clone https://github.com/vous/projet.git"),
          step("Garder un lien vers le projet d'origine.", "Keep a link to the original project.", "git remote add upstream https://github.com/auteur/projet.git"),
          step("Récupérer les nouveautés du projet d'origine.", "Get the latest changes from the original project.", "git pull upstream main"),
          step("Travailler sur une branche, la pousser, puis ouvrir la pull request vers le projet d'origine.", "Work on a branch, push it, then open the pull request to the original project."),
        ],
      },
      c(
        "git pull --rebase",
        "Récupère le travail des autres et replace vos commits par-dessus : l'historique reste en ligne droite.",
        "Gets others' work and replays your commits on top: the history stays in a straight line.",
      ),
      c(
        "echo node_modules/ >> .gitignore",
        "Le fichier .gitignore liste ce que Git doit ignorer : dépendances, fichiers .env, builds.",
        "The .gitignore file lists what Git should ignore: dependencies, .env files, builds.",
      ),
    ],
  },
  {
    id: "oops",
    title: { fr: "Je me suis trompé", en: "I made a mistake" },
    intro: {
      fr: "Presque tout se rattrape avec Git. Trouvez votre situation et suivez les étapes.",
      en: "Almost anything can be fixed with Git. Find your situation and follow the steps.",
    },
    items: [
      {
        kind: "recipe",
        question: { fr: "J'ai fait une faute dans le message de mon dernier commit", en: "I made a typo in my last commit message" },
        steps: [step("Réécrire le message, si le commit n'est pas encore poussé.", "Rewrite the message, if the commit isn't pushed yet.", 'git commit --amend -m "Le bon message"')],
        warn: {
          fr: "Si le commit est déjà sur GitHub, il faudra un git push --force : évitez-le sur une branche partagée.",
          en: "If the commit is already on GitHub, you'll need git push --force: avoid it on a shared branch.",
        },
      },
      {
        kind: "recipe",
        question: { fr: "J'ai oublié un fichier dans mon dernier commit", en: "I forgot a file in my last commit" },
        steps: [
          step("Ajouter le fichier oublié.", "Stage the forgotten file.", "git add fichier-oublie.js"),
          step("L'ajouter au dernier commit, sans changer le message.", "Add it to the last commit, keeping the message.", "git commit --amend --no-edit"),
        ],
      },
      {
        kind: "recipe",
        question: { fr: "Je veux annuler mon dernier commit mais garder mes changements", en: "I want to undo my last commit but keep my changes" },
        steps: [step("Le commit disparaît, les fichiers restent modifiés et prêts à être recommités.", "The commit goes away, the files stay changed and ready to commit again.", "git reset --soft HEAD~1")],
      },
      {
        kind: "recipe",
        question: { fr: "Je veux annuler mes modifications sur un fichier", en: "I want to throw away my changes to a file" },
        steps: [step("Remettre le fichier comme au dernier commit.", "Put the file back as it was at the last commit.", "git restore index.html")],
        warn: { fr: "Les modifications non commitées de ce fichier sont perdues.", en: "Uncommitted changes to this file are lost." },
      },
      {
        kind: "recipe",
        question: { fr: "J'ai fait git add sur un fichier par erreur", en: "I ran git add on a file by mistake" },
        steps: [step("Le retirer du prochain commit. Vos modifications restent dans le fichier.", "Remove it from the next commit. Your changes stay in the file.", "git restore --staged fichier.txt")],
      },
      {
        kind: "recipe",
        question: { fr: "Je dois annuler un commit déjà poussé sur GitHub", en: "I need to undo a commit that's already on GitHub" },
        steps: [
          step("Trouver le code du commit.", "Find the commit's id.", "git log --oneline"),
          step("Créer un nouveau commit qui fait l'inverse. L'historique n'est pas réécrit : c'est sans danger pour l'équipe.", "Create a new commit that does the opposite. The history isn't rewritten, so it's safe for the team.", "git revert a1b2c3d"),
          step("Pousser.", "Push.", "git push"),
        ],
      },
      {
        kind: "recipe",
        question: { fr: "J'ai commité sur main au lieu de ma branche", en: "I committed to main instead of my branch" },
        steps: [
          step("Créer la branche à partir d'ici : elle garde vos commits.", "Create the branch from here: it keeps your commits.", "git switch -c feature/ma-branche"),
          step("Revenir sur main.", "Go back to main.", "git switch main"),
          step("Remettre main comme sur GitHub.", "Reset main to match GitHub.", "git reset --hard origin/main"),
          step("Repartir sur votre branche.", "Go back to your branch.", "git switch feature/ma-branche"),
        ],
        warn: {
          fr: "git reset --hard efface les changements non commités : faites git status avant.",
          en: "git reset --hard erases uncommitted changes: run git status first.",
        },
      },
      {
        kind: "recipe",
        question: { fr: "J'ai un conflit après un pull ou un merge", en: "I have a conflict after a pull or a merge" },
        steps: [
          step("Voir les fichiers en conflit (« both modified »).", "See the conflicting files (“both modified”).", "git status"),
          step(
            "Ouvrir chaque fichier et choisir entre les blocs <<<<<<< et >>>>>>>. VS Code propose « Accept Current » ou « Accept Incoming ».",
            "Open each file and choose between the <<<<<<< and >>>>>>> blocks. VS Code offers “Accept Current” or “Accept Incoming”.",
          ),
          step("Marquer les fichiers comme réglés.", "Mark the files as resolved.", "git add ."),
          step("Terminer la fusion.", "Finish the merge.", "git commit --no-edit"),
          step("Ou tout annuler et revenir avant la fusion.", "Or cancel everything and go back to before the merge.", "git merge --abort"),
        ],
      },
      {
        kind: "recipe",
        question: { fr: "Mon push est refusé (rejected)", en: "My push is rejected" },
        steps: [
          step("Quelqu'un a poussé avant vous. Récupérer son travail et placer vos commits par-dessus.", "Someone pushed before you. Get their work and put your commits on top.", "git pull --rebase"),
          step("Pousser à nouveau.", "Push again.", "git push"),
        ],
      },
      {
        kind: "recipe",
        question: { fr: "J'ai commité un fichier secret (.env, mot de passe)", en: "I committed a secret file (.env, password)" },
        steps: [
          step("Arrêter de suivre le fichier, sans le supprimer de votre ordinateur.", "Stop tracking the file, without deleting it from your computer.", "git rm --cached .env"),
          step("L'ajouter au .gitignore.", "Add it to .gitignore.", "echo .env >> .gitignore"),
          step("Commiter et pousser.", "Commit and push.", 'git commit -am "Retire .env du dépôt" && git push'),
          step("Changer tout de suite les mots de passe et clés qu'il contenait.", "Change the passwords and keys it contained right away."),
        ],
        warn: {
          fr: "Le fichier reste lisible dans l'historique : seul un changement des secrets vous protège vraiment.",
          en: "The file can still be read in the history: only changing the secrets really protects you.",
        },
      },
      {
        kind: "recipe",
        question: { fr: "J'ai perdu des commits (reset, branche supprimée)", en: "I lost some commits (reset, deleted branch)" },
        steps: [
          step("Git garde la trace de tout ce que vous avez fait ces derniers jours. Repérer la ligne d'avant l'erreur.", "Git keeps a record of everything you did in the last days. Find the line from before the mistake.", "git reflog"),
          step("Créer une branche à cet endroit pour tout récupérer.", "Create a branch at that point to get everything back.", "git switch -c sauvetage a1b2c3d"),
        ],
      },
    ],
  },
];

/** L'ancre d'une situation (/git#oops-3), pour y aller directement depuis Ctrl+K. */
export function recipeAnchor(chapterId: string, item: GitCommand | GitRecipe): string {
  const chapter = GIT_CHAPTERS.find((c) => c.id === chapterId);
  return `${chapterId}-${chapter ? chapter.items.indexOf(item) : 0}`;
}

/** Minuscules sans accents, pour la recherche. */
export function normalizeSearch(text: string): string {
  return text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
}

/** Tout le texte d'un élément, dans la langue affichée : ce que la recherche parcourt. */
export function searchableText(item: GitCommand | GitRecipe, locale: Locale): string {
  const parts =
    item.kind === "command"
      ? [item.cmd, item.text[locale], item.warn?.[locale]]
      : [item.question[locale], item.warn?.[locale], ...item.steps.flatMap((s) => [s.cmd, s.text[locale]])];
  return normalizeSearch(parts.filter(Boolean).join(" "));
}
