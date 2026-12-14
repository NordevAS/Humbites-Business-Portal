# Menybygger

Under Meny lagres grunnpris og valggrupper for den valgte matvognen via PATCH av
booking-settings med feltet menuBuilder. Beløp lagres i øre. Rekkefølgen i groups
bestemmer visningen. Bedriften velger selv navn på hver gruppe og legger til alternativer med
navn og pris direkte i gruppen. Tidligere lagrede retter og kategorier ligger
fortsatt i databasen.

Pris per person kan kombineres med en oppmøtepris. Arrangementspakker har en fast pris og en inkludert kapasitet. Eieren kan tillate flere gjester og angi prisen per ekstra gjest.

Menyvalgene bestemmer hvilke retter som tilbys. Serveringsregelen bestemmer antall inkluderte porsjoner. Hver rett kan ha et eget tillegg per gjest, per oppgradert porsjon eller per arrangement. Oppgraderte porsjoner inngår i den valgte serveringsmengden.

## Minstepris per oppdrag

Feltet `minimumTotalMinor` er valgfritt. Grunnpris og oppmøte løftes til eventuell minstepris før valgte pristillegg legges til. Dette gjelder også tidligere lagrede menyer.
Ved 125 kr per person og 5 000 kr i minstepris uten andre kostnader dekker
minsteprisen opptil 40 personer. For 41 personer blir summen 5 125 kr.

Lagring krever en backend som støtter feltet. Aktiver den før bedriftsportalen.

## Sesongvarer

Pilene til venstre flytter en gruppe opp eller ned. Deaktiver skjuler gruppen
for kunder og fjerner den fra forhåndsvisning og prisberegning. Alternativene,
reglene og plasseringen beholdes. Velg Aktiver for å vise gruppen igjen.
Grupper uten feltet `enabled` er aktive.

## Flere språk

Åpne en valggruppe og utvid «Flere språk» under alternativene. Velg norsk eller
engelsk og fyll inn gruppenavn, beskrivelse og navn på alternativene der du
ønsker egne tekster. Du kan bytte språk før du lagrer. Tøm et felt for å bruke
originalteksten igjen. «Prøv menyen» lar deg kontrollere tekstene på begge språk.

Valggruppen lagrer `names` og `descriptions`, mens hvert alternativ kan ha
`names`. Feltene er valgfrie objekter med språkkodene `nb` og `en`.

## Rekkefølge på alternativer

Under «Rediger valggruppe» flytter pilene et alternativ opp eller ned blant
andre inkluderte alternativer eller andre alternativer med tillegg. Ved lagring
kommer inkluderte alternativer først. Pris, navn og språkversjoner følger med.
