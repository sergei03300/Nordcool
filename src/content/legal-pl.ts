// DRAFT legal texts (Polish, binding version). Must be reviewed by a lawyer before launch.
// {{field}} is replaced with seller details from src/lib/company.ts.
import type { LegalDoc } from "@/lib/legal";
import { SITE_NAME } from "@/lib/site";

export const legalPl: Record<string, LegalDoc> = {
  terms: {
    title: "Regulamin sklepu internetowego",
    sections: [
      { h: "§1. Postanowienia ogólne", p: [
        `Sklep internetowy ${SITE_NAME} prowadzi {{name}}, {{address}}, NIP {{nip}}, REGON {{regon}}, wpisany do {{register}} (dalej: Sprzedawca). Kontakt: {{email}}, tel. {{phone}}.`,
        "Regulamin określa zasady korzystania ze sklepu, składania zamówień, dostawy, płatności, odstąpienia od umowy i reklamacji. Regulamin jest udostępniany nieodpłatnie przed zawarciem umowy w sposób umożliwiający jego pobranie i zapisanie.",
        "Sklep sprzedaje zamienniki (części nieoryginalne) do agregatów chłodniczych. Nazwy i numery producentów (np. Thermo King, Carrier Transicold) służą wyłącznie do identyfikacji, do jakich urządzeń pasuje część.",
        "Ceny podane są w złotych polskich i zawierają podatek VAT. Koszt dostawy jest podawany przed złożeniem zamówienia.",
      ]},
      { h: "§2. Wymagania techniczne i usługi elektroniczne", p: [
        "Do korzystania ze sklepu potrzebne jest urządzenie z dostępem do internetu, aktualna przeglądarka internetowa i adres e-mail.",
        "Sprzedawca świadczy drogą elektroniczną usługi: wyszukiwarki, koszyka i formularza zamówienia. Umowa o te usługi jest zawierana na czas korzystania z nich i kończy się z chwilą opuszczenia sklepu.",
        "Sprzedawca świadczy także usługę Konta klienta (historia zamówień, zapisane dane do zamówienia). Umowa o prowadzenie Konta jest zawierana na czas nieoznaczony z chwilą rejestracji. Klient może ją w każdej chwili rozwiązać, usuwając Konto w panelu „Moje konto”. Zamówienia można składać także bez Konta.",
        "Zakazane jest dostarczanie treści o charakterze bezprawnym.",
      ]},
      { h: "§3. Zamówienia i zawarcie umowy", p: [
        "Zamówienie składa się przez formularz w sklepie. Kupujący podaje dane kontaktowe, wybiera sposób dostawy i potwierdza zamówienie przyciskiem z informacją o obowiązku zapłaty.",
        "Po złożeniu zamówienia Kupujący otrzymuje potwierdzenie na adres e-mail. Umowa sprzedaży zostaje zawarta z chwilą otrzymania przez Kupującego potwierdzenia przyjęcia zamówienia do realizacji.",
      ]},
      { h: "§4. Płatności", p: [
        "Dostępne metody płatności: przelew tradycyjny na rachunek bankowy Sprzedawcy (dane do przelewu Kupujący otrzymuje po złożeniu zamówienia oraz e-mailem; w tytule przelewu należy podać numer zamówienia) oraz płatność przy odbiorze osobistym. Zamówienia opłacane przelewem wysyłamy po zaksięgowaniu wpłaty. [DO UZUPEŁNIENIA po podłączeniu Przelewy24: BLIK, karta, szybki przelew.]",
        "Termin płatności przelewem: 7 dni od złożenia zamówienia [DO POTWIERDZENIA]. Brak płatności w terminie może skutkować anulowaniem zamówienia.",
      ]},
      { h: "§5. Dostawa", p: [
        "Dostawa odbywa się na terytorium Polski [oraz UE — DO UZUPEŁNIENIA] za pośrednictwem InPost (Paczkomat, kurier) lub przez odbiór osobisty.",
        "Czas realizacji zamówienia: [DO UZUPEŁNIENIA] dni robocze od zaksięgowania płatności, plus czas dostawy przewoźnika.",
      ]},
      { h: "§6. Prawo odstąpienia od umowy", p: [
        "Konsument oraz przedsiębiorca prowadzący jednoosobową działalność gospodarczą, dla którego umowa nie ma charakteru zawodowego, może odstąpić od umowy w terminie 14 dni bez podawania przyczyny. Termin liczy się od objęcia rzeczy w posiadanie.",
        "Aby odstąpić od umowy, wystarczy wysłać oświadczenie na adres {{email}} przed upływem terminu. Zasady i formularz opisuje strona „Zwroty”.",
        "Sprzedawca zwraca wszystkie płatności, w tym najtańszy oferowany koszt dostawy, w ciągu 14 dni od otrzymania oświadczenia, tą samą metodą płatności. Sprzedawca może wstrzymać zwrot do chwili otrzymania rzeczy lub dowodu jej odesłania.",
        "Bezpośredni koszt odesłania rzeczy ponosi Kupujący. Kupujący odpowiada za zmniejszenie wartości rzeczy wynikające z korzystania z niej w sposób wykraczający poza konieczny do stwierdzenia jej charakteru, cech i funkcjonowania (np. montaż w urządzeniu).",
      ]},
      { h: "§7. Reklamacje (niezgodność towaru z umową)", p: [
        "Sprzedawca odpowiada wobec konsumenta za brak zgodności towaru z umową istniejący w chwili dostarczenia i ujawniony w ciągu dwóch lat, na zasadach ustawy o prawach konsumenta.",
        "Reklamację można złożyć na adres {{email}} lub {{address}}. Warto podać numer zamówienia, opis wady i żądanie. Sprzedawca odpowiada w ciągu 14 dni.",
        "Wobec Kupujących będących przedsiębiorcami (z wyjątkiem osób z §6) odpowiedzialność z tytułu rękojmi jest wyłączona [DO DECYZJI WŁAŚCICIELA I PRAWNIKA].",
      ]},
      { h: "§8. Pozasądowe rozwiązywanie sporów", p: [
        "Konsument może skorzystać z pomocy miejskiego lub powiatowego rzecznika konsumentów, organizacji konsumenckich oraz wojewódzkich inspektoratów Inspekcji Handlowej. Informacje: www.uokik.gov.pl.",
      ]},
      { h: "§9. Postanowienia końcowe", p: [
        "Dane osobowe są przetwarzane zgodnie z Polityką prywatności.",
        "Zmiany regulaminu nie dotyczą zamówień złożonych przed ich wejściem w życie.",
        "W sprawach nieuregulowanych stosuje się przepisy prawa polskiego, w szczególności Kodeksu cywilnego i ustawy o prawach konsumenta. Wybór prawa nie pozbawia konsumenta ochrony przysługującej mu na podstawie przepisów kraju jego zamieszkania.",
      ]},
    ],
  },
  privacy: {
    title: "Polityka prywatności (RODO)",
    sections: [
      { h: "Administrator danych", p: [
        "Administratorem danych osobowych jest {{name}}, {{address}}, NIP {{nip}}. Kontakt w sprawach danych: {{email}}.",
      ]},
      { h: "Jakie dane i w jakim celu", p: [
        "Realizacja zamówienia i umowy sprzedaży: imię i nazwisko, e-mail, telefon, adres lub numer Paczkomatu, dane firmy i NIP (jeśli podane). Podstawa: art. 6 ust. 1 lit. b RODO.",
        "Wystawienie faktur i obowiązki księgowe i podatkowe. Podstawa: art. 6 ust. 1 lit. c RODO.",
        "Obsługa reklamacji, zwrotów i ewentualnych roszczeń. Podstawa: prawnie uzasadniony interes administratora (art. 6 ust. 1 lit. f RODO).",
        "Prowadzenie Konta klienta (jeśli je założysz): e-mail, hasło w postaci zaszyfrowanego skrótu, imię i nazwisko, telefon, dane firmy, domyślny adres dostawy, historia zamówień. Podstawa: art. 6 ust. 1 lit. b RODO.",
        "Odpowiedź na wiadomość z formularza kontaktowego: imię, e-mail, telefon i numer zamówienia (jeśli podane), treść wiadomości. Podstawa: zgoda (art. 6 ust. 1 lit. a RODO) oraz prawnie uzasadniony interes administratora (art. 6 ust. 1 lit. f RODO). Wiadomości przechowujemy do 2 lat od ostatniego kontaktu [DO POTWIERDZENIA].",
        "Czat z konsultantem online (asystent AI): treść wiadomości, zawartość koszyka, adres otwartej strony; zalogowanym klientom asystent na ich prośbę odczytuje dane Konta i zamówień oraz przygotowuje zamówienie, które powstaje dopiero po kliknięciu przez Ciebie „Potwierdzam zamówienie”. Podstawa: art. 6 ust. 1 lit. b i f RODO. Historię czatu przechowujemy do 12 miesięcy [DO POTWIERDZENIA]. Odpowiedzi AI mogą zawierać błędy; asystent nie podejmuje sam decyzji wywołujących skutki prawne.",
        "Podanie danych jest dobrowolne, ale niezbędne do złożenia zamówienia.",
      ]},
      { h: "Odbiorcy danych", p: [
        "Dane mogą być przekazywane: firmie kurierskiej InPost, operatorowi płatności Przelewy24 (po podłączeniu), dostawcy hostingu i poczty e-mail, biuru rachunkowemu, dostawcy modelu AI dla czatu (Anthropic PBC, USA, na podstawie standardowych klauzul umownych UE) — tylko wiadomości czatu i dane potrzebne do odpowiedzi. [DO UZUPEŁNIENIA: nazwy dostawców.]",
        "Dane nie są przekazywane poza Europejski Obszar Gospodarczy, z wyjątkiem wiadomości czatu z konsultantem AI (patrz wyżej) [DO POTWIERDZENIA po wyborze hostingu].",
      ]},
      { h: "Jak długo przechowujemy dane", p: [
        "Dane zamówień: przez okres przedawnienia roszczeń oraz przez 5 lat od końca roku podatkowego ze względu na przepisy podatkowe.",
        "Dane Konta: do czasu usunięcia Konta. Po usunięciu Konta zamówienia są przechowywane jak wyżej.",
      ]},
      { h: "Twoje prawa", p: [
        "Przysługuje Ci prawo dostępu do danych, ich sprostowania, usunięcia, ograniczenia przetwarzania, przenoszenia oraz sprzeciwu wobec przetwarzania na podstawie uzasadnionego interesu.",
        "Masz prawo wnieść skargę do Prezesa Urzędu Ochrony Danych Osobowych (ul. Stawki 2, 00-193 Warszawa).",
      ]},
      { h: "Pliki cookie i pamięć przeglądarki", p: [
        "Zasady opisuje Polityka cookies.",
      ]},
    ],
  },
  returns: {
    title: "Zwroty i reklamacje",
    sections: [
      { h: "Zwrot w ciągu 14 dni", p: [
        "Jeśli kupujesz jako konsument lub jako przedsiębiorca na prawach konsumenta, możesz odstąpić od umowy w ciągu 14 dni od otrzymania przesyłki bez podawania przyczyny.",
        "Wyślij oświadczenie na {{email}}, podając numer zamówienia. Możesz użyć wzoru poniżej, ale nie jest to obowiązkowe.",
        "Odeślij część w ciągu 14 dni od oświadczenia na adres: {{returnAddress}}. Koszt odesłania pokrywa kupujący.",
        "Pieniądze zwracamy w ciągu 14 dni od otrzymania oświadczenia (możemy poczekać na zwrot przesyłki).",
        "Część zamontowana w urządzeniu lub nosząca ślady użycia może mieć obniżoną wartość. Za to obniżenie odpowiada kupujący.",
      ]},
      { h: "Wzór formularza odstąpienia od umowy", p: [
        "Adresat: {{name}}, {{address}}, {{email}}.",
        "Ja/My (*) niniejszym informuję/informujemy (*) o moim/naszym odstąpieniu od umowy sprzedaży następujących rzeczy: …",
        "Data zawarcia umowy / data odbioru (*): … Numer zamówienia: … Imię i nazwisko konsumenta(-ów): … Adres konsumenta(-ów): …",
        "Podpis konsumenta(-ów) (tylko jeżeli formularz jest przesyłany w wersji papierowej). Data: … (*) Niepotrzebne skreślić.",
      ]},
      { h: "Reklamacje", p: [
        "Jeśli część jest niezgodna z umową (np. wadliwa lub nie pasuje mimo zgodności numeru), napisz na {{email}}: numer zamówienia, opis problemu, zdjęcia i Twoje żądanie (naprawa, wymiana, obniżenie ceny lub odstąpienie). Odpowiemy w ciągu 14 dni.",
      ]},
    ],
  },
  cookies: {
    title: "Polityka cookies",
    sections: [
      { h: "Co zapisujemy w przeglądarce", p: [
        "Sklep zapisuje w pamięci przeglądarki (localStorage) zawartość koszyka oraz informację o zamknięciu komunikatu o cookies. Te dane są niezbędne do działania sklepu i nie służą do śledzenia.",
        "Po zalogowaniu do Konta sklep zapisuje plik cookie sesji (nc_session, ważny 30 dni lub do wylogowania). Jest niezbędny do działania Konta.",
        "Jeśli piszesz na czacie z konsultantem: historia czatu jest zapisywana w pamięci przeglądarki (localStorage), a gościom ustawiamy plik cookie nc_chat (90 dni), aby można było kontynuować rozmowę. Służą tylko do działania czatu.",
        "Sklep nie używa obecnie plików cookie analitycznych ani marketingowych. Jeśli zostaną dodane, zapytamy o zgodę przed ich użyciem.",
      ]},
      { h: "Jak zarządzać", p: [
        "Możesz usunąć dane sklepu w ustawieniach przeglądarki. Spowoduje to wyczyszczenie koszyka.",
      ]},
    ],
  },
};
