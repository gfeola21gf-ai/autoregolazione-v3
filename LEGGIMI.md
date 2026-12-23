# Autoregolazione 3 — guida

**Indirizzo di prova:** https://gfeola21gf-ai.github.io/autoregolazione-v3/
(sull'iPhone: Safari → Condividi → «Aggiungi alla schermata Home»). Usa gli stessi dati delle altre versioni.

## Come si usa
1. **Oggi** ha due cose: **Nuovo ciclo** e **Fatti oggi**, lo storico dei cicli della giornata (tocca un ciclo per rivederlo).
2. **Nuovo ciclo**: esame, obiettivo (se vuoi), durata (trascina la rotella, usa − e + o scrivi il numero), quanti cicli, pausa,
   **pausa lunga** e ogni quanti cicli farla («Lunga ogni 4 cicli») → **Inizia**. La striscia sotto ti fa vedere la serie e a che ora finisci.
   L'app ricorda le ultime scelte: se vanno bene, basta un tocco. Sul Mac: **N**, scrivi l'obiettivo, Invio.
   Mentre studi puoi aggiungere o togliere un ciclo con **+** e **−**. Dopo l'ultimo ciclo il timer si ferma.
3. Il **timer** sta al centro di Oggi; nelle altre pagine resta in vista (in basso a sinistra sul Mac, in basso sul telefono). **F** lo apre a schermo intero,
   **Spazio** mette in pausa.
4. A fine ciclo il **feedback** si apre durante la pausa: obiettivo ✓ ≈ ✕, cosa hai fatto (scritto o dettato), qualità ed emozioni
   (partono vuote), e l'**obiettivo del ciclo dopo**, che ritrovi già scritto quando riparti. Sul Mac: 1–0 voti, Invio salva.
   «Scarta» butta un ciclo partito per sbaglio: dopo la pausa lo rifai.
   **Esci dai cicli** ferma i cicli quando vuoi: se stavi studiando, quei minuti vanno nel feedback.
5. **Diario** (Settimana / Mese) ed **Esami**: nella pagina dell'esame le mappe (anche scritte «Mappa 6» o «Dipolo»)
   con il tempo e il ritmo, e le **prove di valutazione** (tocca il cerchio: superata → non superata → da fare).
6. Il **mentore** si apre con **M** (o il cervello).

## Tasti sul Mac
N nuovo ciclo / salta la pausa · F timer · Spazio pausa · M mentore · O Oggi · D Diario · Esc chiude.

## Impostazioni
- **Timer e suoni**: partenze automatiche, suono, «Ferma la musica», schermo acceso.
- **Mentore**: Sonnet (normale) o Opus (più bravo, costa il doppio). **Tetto del mese**: oltre il tetto l'IA si ferma.

## Fermare la musica sul Mac (una volta sola)
1. Apri l'app **Comandi rapidi** → **+** (nuovo comando).
2. Cerca l'azione **«Riproduci/Pausa»** (o «Metti in pausa») e aggiungila.
3. Chiama il comando esattamente **Pausa musica**.
4. Nell'app: Impostazioni → Timer → attiva «Usa il comando «Pausa musica»». La prima volta Safari chiede il permesso: consenti.
Sull'iPhone non serve niente: il suono del timer ferma Spotify da solo.

## Piani di studio
Si scrivono parlando con Claude: finiscono in `~/Documents/STUDIO/Piani/` e Claude li manda all'app
(`python3 supabase/ponte.py piani`). Il mentore li legge.

## Pubblicare una modifica
Dal Terminale, nella cartella `Applicazioni`: `bash pubblica.sh AutoregolazioneV3`
