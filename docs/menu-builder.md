# Menybygger

Under Meny lagres grunnpris og valggrupper for den valgte matvognen via PATCH av
booking-settings med feltet menuBuilder. Beløp lagres i øre. Rekkefølgen i groups
bestemmer visningen. En gruppe kan inneholde egne alternativer eller kopier av navn
og pris fra rettene. Kopiene oppdateres ikke når originalretten endres.

Prøv menyen viser grunnpris og tillegg per person. Ved valg med antall gjelder
prisen per enhet og grensene totalt for gruppen. En tom øvre grense lagres som
null. Automatiske alternativer telles én gang per person. Leie og transport
inngår ikke i forhåndsvisningen. Kundeportalen og bestillings-API-et bruker
fortsatt den eksisterende rettlisten.
