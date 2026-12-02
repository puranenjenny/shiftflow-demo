# ShiftFlow – demo-ohjeet

ShiftFlow on siivouskäyntien suunnitteluun ja sijaisjärjestelyihin kehitetty selainpohjainen demosovellus. Sen tavoitteena on helpottaa esihenkilön päivittäistä työtä automatisoimalla sijaisten etsimistä, sijaispyyntöjen lähettämistä ja kalenterien päivittämistä.

[**Avaa ShiftFlow-demo**](https://puranenjenny.dev/shiftflow-demo/)

## Sovelluksen käyttäminen

Sovelluksessa on kaksi käyttäjäroolia, joiden välillä voi vaihtaa sivun yläreunasta:

- **Esihenkilö:** hallinnoi siivouskäyntejä, ilmoittaa poissaoloja ja seuraa sijaisjärjestelyjä.
- **Työntekijä:** tarkastelee omaa kalenteriaan, vastaa sijaispyyntöihin ja ilmoittaa poissaoloja.

Kaikki tiedot ovat kuvitteellisia. Esimerkkikäynnit muodostetaan kuluvalle ja seuraavalle viikolle, joten alla olevia ohjeita voi kokeilla viikonpäivästä riippumatta.

Voit kokeilla sovelluksen toimintoja vapaasti ja haluamassasi järjestyksessä. Tekemäsi muutokset vaikuttavat työntekijöiden käytettävyyteen ja sijaisjärjestelyihin.

Alla olevat esimerkit perustuvat alkuperäisiin esimerkkitietoihin. Voit tarvittaessa palauttaa ne valitsemalla **Palauta alkutilaan**.

## 1. Automaattinen sijaisjärjestely

Tässä esimerkissä kokeillaan automaattista sijaisten etsimistä, sijaispyyntöihin vastaamista ja tilannetta, jossa sopivaa sijaista ei löydy.

### Ilmoita poissaolo

1. Valitse **Esihenkilö**.
2. Ilmoita Aino Virtaselle koko päivän sairauspoissaolo ensi viikon keskiviikolle.
3. Tallenna ja vahvista poissaolo.

Sovellus tunnistaa kaksi sijaista tarvitsevaa käyntiä:

| Siivouskäynti | Sijaishaun tulos |
| --- | --- |
| Kalliolan Toimistotalo, 08:00–10:00 | Joonas ja Mika ovat käytettävissä. |
| Kuntosali Voimapiste, 13:00–15:00 | Sopivaa sijaista ei löydy. |

Sijaispyynnöt lähetetään automaattisesti sopiville työntekijöille. Sovellus huomioi työajat, muut varaukset, siirtymäajat ja työntekijöiden varausasteet.

### Vastaa sijaispyyntöihin

1. Vaihda työntekijän näkymään ja valitse **Mika Korhonen**. Hylkää sijaispyyntö.
2. Vaihda työntekijäksi **Joonas Mäkelä** ja hyväksy pyyntö.
3. Palaa esihenkilön näkymään.

Kalliolan siivouskäynti on nyt siirtynyt Joonakselle ja kalenterit ovat päivittyneet automaattisesti.

### Ratkaise poikkeustilanne

Kuntosali Voimapisteen käynnille ei vielä löytynyt sijaista. Käytettävyyden esteet näkyvät kohdassa **Ei käytettävissä**.

1. Siirry kalenterissa ensi viikolle.
2. Peruuta Joonaksen keskiviikon käynti Päiväkoti Satumetsässä klo 12:30–16:00.
3. Joonas näkyy nyt sopivana sijaisena. Valitse **Lähetä pyynnöt uudelleen**.
4. Vaihda Joonaksen työntekijänäkymään ja hyväksy uusi sijaispyyntö.

Molemmille Ainon käynneille on nyt vahvistettu sijainen.

## 2. Siivouskäyntien suunnittelu

Palauta sovellus tarvittaessa alkutilaan, jotta työntekijöiden varausasteet vastaavat esimerkkiä. Valitse esihenkilön näkymä.

Valitse uuden siivouskäynnin asiakkaaksi **Hammaslääkäriasema Hymykaari** ja päivämääräksi ensi viikon torstai.

Kokeile seuraavia kellonaikoja:

| Kellonaika | Odotettu tulos |
| --- | --- |
| 12:00–14:00 | Joonas valitaan automaattisesti. Mikan siirtymäaika ei riitä. |
| 12:30–14:30 | Myös Mika on käytettävissä. |
| 09:00–11:00 | Kukaan ei ole käytettävissä, eikä käyntiä voi lisätä. |
| 21:00–22:00 | Ajankohta on kaikkien työvuorojen ulkopuolella. |

Työntekijöiden käytettävyys ja varausasteet päivittyvät valintojen muuttuessa.

### Käynnin muokkaaminen ja poistaminen

1. Lisää Hymykaaren käynti klo 12:30–14:30 Joonakselle.
2. Avaa käynti kalenterista, muuta päättymisajaksi 15:00 ja tallenna muutokset.
3. Kokeile tämän jälkeen käynnin peruuttamista ja poistamista kalenterista.

### Taukomuistutus

Kokeile lisätä käynti Asianajotoimisto Lakipolkuun ensi viikon torstaille klo 10:30–12:30.

Ainon kohdalla näkyy muistutus riittävän tauon järjestämisestä. Muistutus ei estä käynnin lisäämistä.

## 3. Muita kokeiltavia toimintoja

### Sijaispyynnön uudelleenharkinta

Palauta sovellus alkutilaan ja ilmoita Ainon poissaolo ensimmäisen esimerkin mukaisesti. Hylkää sijaispyyntö Mikan työntekijänäkymässä, avaa **Aiemmat sijaispyynnöt** ja valitse **Hyväksy sittenkin**.

Käynti siirtyy Mikalle ja Joonaksen pyyntö sulkeutuu.

### Sijaispyyntöjen peruuttaminen

Palauta sovellus alkutilaan ja ilmoita Ainon poissaolo ensimmäisen esimerkin mukaisesti. Valitse esihenkilön näkymässä Kalliolan käynnin kohdalta **Peruuta sijaispyynnöt**.

Tarkista perutut pyynnöt työntekijän näkymässä ja kokeile niiden lähettämistä uudelleen esihenkilön näkymästä.

### Osittainen poissaolo

Ilmoita esihenkilön näkymässä Mikalle poissaolo ensi viikon torstaille klo 09:00–11:00.

Sovellus tunnistaa poissaolon kanssa päällekkäisen siivouskäynnin ja käynnistää sijaishaun. Vapaapäivällä olevat työntekijät näytetään erikseen mahdollista yhteydenottoa varten.

### Työntekijän oma poissaolo

Valitse työntekijän näkymässä Joonas ja avaa **Poissaolot**. Kokeile ilmoittaa poissaolo ensin kuluvalle päivälle ja sitten ensi viikon torstaille.

Samalle päivälle alkavaa poissaoloa ei voi ilmoittaa työntekijän näkymästä. Tulevalle päivälle ilmoitettu poissaolo käynnistää sijaishaun automaattisesti.

### Tietojen säilyminen

Tee sovelluksessa muutoksia ja päivitä selain. Muutokset säilyvät sivun uudelleenlatauksen jälkeen.

Valitsemalla **Palauta alkutilaan** voit aloittaa demon uudelleen.

## Demon rajaukset

- Käyttäjäroolit ja sijaispyynnöt simuloidaan yhdessä selaimessa. Sovelluksessa ei ole kirjautumista, todellista viestien lähettämistä tai monikäyttäjätukea.
- Tiedot tallennetaan selaimeen. Esimerkkitiedot muodostetaan uudelleen kalenteriviikon vaihtuessa.
- Työntekijöiden työajat noudattavat viikoittaisia työvuoroja.
- Siirtymäajat perustuvat yksinkertaistettuihin oletuksiin, eivät todelliseen reittihakuun.
- Taukomuistutukset perustuvat demoa varten määriteltyihin sääntöihin, eivät työaikalainsäädännön tulkintaan.
- Sijaispyynnöillä ei ole automaattista vanhenemisaikaa.
