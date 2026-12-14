# Menybygger

Under Meny lagres grunnpris og valggrupper for den valgte matvognen via PATCH av
booking-settings med feltet menuBuilder. Beløp lagres i øre. Rekkefølgen i groups
bestemmer visningen. Bedriften velger selv navn på hver gruppe og legger til alternativer med
navn og pris direkte i gruppen. Tidligere lagrede retter og kategorier ligger
fortsatt i databasen.

Prøv menyen viser grunnpris og tillegg per person. Ved valg med antall gjelder
prisen per enhet og grensene totalt for gruppen. En tom øvre grense lagres som
null. Automatiske alternativer telles én gang per person. Leie med transport
og rigg inngår i totalen.

## Minstepris per oppdrag

Feltet `minimumTotalMinor` er valgfritt. Null eller utelatt felt gir vanlig pris.
Kunden betaler det høyeste av minsteprisen og summen av mat, tillegg og leie.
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
