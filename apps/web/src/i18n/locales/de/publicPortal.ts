import type { enPublicPortal } from '../en/publicPortal'

export const dePublicPortal: typeof enPublicPortal = {
  heading: 'Alle Aufträge. Ein klarer Ablauf.',
  intro:
    'HandwerkFlow verbindet Kundenanfragen, Arbeitsaufträge, Termine und Arbeitsberichte für Handwerksbetriebe und ihre Teams.',
  signIn: 'Anmelden',
  register: 'Konto erstellen',
  track: 'Anfrage verfolgen',
  workflow: 'Von der ersten Anfrage bis zum Abschlussbericht',
  steps: [
    {
      title: 'Annehmen und zuweisen',
      description:
        'Kundenanfragen erfassen, Einsatzorte verwalten und Aufträge den passenden Technikern zuweisen.',
    },
    {
      title: 'Planen und ausführen',
      description: 'Termine mit Arbeitszeiten abstimmen und den Fortschritt im Team verfolgen.',
    },
    {
      title: 'Dokumentieren und prüfen',
      description:
        'Arbeiten, Zeiten, Materialien und Fotos erfassen und den Abschlussbericht prüfen.',
    },
  ],
  preview: 'Beispielablauf',
  previewRequest: 'Serviceanfrage',
  previewOrder: 'Zugewiesener Auftrag',
  previewReport: 'Arbeitsbericht',
  trackingTitle: 'Bereits eine Serviceanfrage gestellt?',
  trackingDescription:
    'Mit dem privaten Link Ihres Dienstleisters können Sie den aktuellen Status ohne eigenes Konto abrufen.',
  mobileTitle: 'HandwerkFlow unterwegs',
  mobileDescription:
    'Eine eigenständige mobile App für Techniker ist geplant. Bis dahin steht HandwerkFlow im Browser zur Verfügung.',
  menu: 'Öffentliche Navigation',
  imageAlt: 'Servicetechniker mit einem Tablet in einer Werkstatt',
}
