# Предложение дополнения политики — НЕ ОПУБЛИКОВАНО

Идентификатор уведомления: `mypage-attribution-2026-12-01-v1`. Это проект, а не дата вступления в силу. При утверждении владелец определяет фактическую дату. Действующая политика и версия согласия на подбор в этом PR не меняются.

## Оценка

UTM, связанные с UUID заявки/контактом, нельзя объявлять анонимными только потому, что значения — общие коды. Цель оценки каналов отличается от подбора работы. Отсутствие cookies само по себе не доказывает отсутствия требований ePrivacy: EDPB рассматривает также URL tracking. Консервативная реализация предлагает отдельное свободное consent перед чтением/передачей URL-меток; отказ не мешает подбору. Это не согласие на рассылки или Meta Pixel.

До включения владелец утверждает формулировку, основание ст. 6(1)(a) GDPR для дополнительной цели, срок, получателей и процедуру отдельного отзыва; проверяет применимость местных правил ePrivacy. Существующие нерешённые вопросы международных передач не считаются автоматически решёнными этим дополнением.

Официальные источники: [EDPB, Guidelines 2/2023 v2, URL tracking](https://www.edpb.europa.eu/system/files/documents/2024-10/edpb_guidelines_202302_technical_scope_art_53_eprivacydirective_v2_en_0.pdf); [GDPR, статья 7 — отдельность и отзыв согласия](https://eur-lex.europa.eu/eli/reg/2016/679/oj).

## RU — предлагаемый раздел с якорем attribution

### Источник заявки — отдельный необязательный выбор

Если вы отдельно разрешите, при отправке заявки мы прочитаем из URL текущей страницы общие метки utm_source, utm_medium, utm_campaign, utm_content и utm_term, чтобы понимать, из какого канала поступило обращение, и оценивать каналы привлечения. Принимаются только разрешённые общие коды; имена, контакты, полные URL, идентификаторы посетителей и произвольные значения для этой цели не собираются. Отсутствующий источник обозначается unknown; это не подтверждает прямой переход.

После отдельного разрешения общие метки также добавляются к внутренним ссылкам между основными страницами и языковыми версиями. Без разрешения ссылки не меняются. При снятии отметки исходные ссылки восстанавливаются. Согласие не включается в ссылку и не сохраняется между страницами: на новой странице, при возврате назад или открытии скопированного адреса нужно выбрать его заново. Можно отказаться и отправить обычную заявку без меток. Общие метки могут оставаться в истории браузера, технических логах хостинга и скопированных ссылках; не включайте в исходные URL личные сведения. Кампании ограничены кодами recruiter_promotion и pl_general, а не идентификаторами людей.

Метки связаны с номером заявки и поэтому обрабатываются как персональные данные. Основание дополнительной обработки — ваше отдельное добровольное согласие, статья 6(1)(a) GDPR. Отказ не влияет на возможность отправить заявку и получить подбор работы. Это согласие не разрешает рекламные рассылки.

Данные проходят через Cloudflare Worker в Google Apps Script и отдельную вкладку Google Sheets; источник и код кампании также могут включаться в уведомление существующей закрытой группы Telegram. Получатели, ограничения доступа и международные передачи описываются в соответствующих разделах основной политики. Полный Referer и IP для этой маркетинговой цели не сохраняются; cookies, localStorage и sessionStorage для атрибуции не используются.

Метки и подтверждение этого выбора хранятся вместе с заявкой не дольше 6 месяцев с её получения. Согласие на источник можно отозвать отдельно от согласия на подбор работы: напишите Ivan Zdaniekin на ivanz.astarta@gmail.com и укажите номер заявки, если он известен. После подтверждения запроса метки удаляются из управляемой вкладки и рабочей копии журнала; новая передача прекращается. Если метки уже попали в Telegram или управляемый экспорт, владелец отдельно проверяет удаление этих копий. Минимальный UUID-маркер отзыва без меток сохраняется для предотвращения восстановления до штатного удаления заявки. История и резервные копии поставщиков подлежат ограничениям и процедурам основной политики.

## PL — proponowany rozdział

### Źródło zgłoszenia — osobny, dobrowolny wybór

Jeżeli udzielisz osobnej zgody, podczas wysyłania zgłoszenia odczytamy z adresu bieżącej strony ogólne oznaczenia utm_source, utm_medium, utm_campaign, utm_content i utm_term, aby rozpoznać kanał pozyskania zgłoszenia i oceniać kanały dotarcia. Akceptowane są wyłącznie dozwolone ogólne kody; imiona, dane kontaktowe, pełne adresy URL, identyfikatory odwiedzających i dowolny tekst nie są zbierane w tym celu. Brak źródła oznaczany jest jako unknown i nie potwierdza wejścia bezpośredniego.

Po udzieleniu osobnej zgody ogólne oznaczenia są także dodawane do wewnętrznych linków pomiędzy głównymi stronami i wersjami językowymi. Bez zgody linki nie są zmieniane. Po odznaczeniu przywracane są pierwotne linki. Zgoda nie jest częścią linku ani nie jest zachowywana pomiędzy stronami: na nowej stronie, po powrocie lub otwarciu skopiowanego adresu wybór trzeba powtórzyć. Można odmówić i wysłać zwykłe zgłoszenie bez oznaczeń. Ogólne oznaczenia mogą pozostać w historii przeglądarki, technicznych logach hostingu i skopiowanych linkach; nie umieszczaj danych osobowych w adresach wejściowych. Kampanie są ograniczone do kodów recruiter_promotion i pl_general, bez identyfikatorów osób.

Oznaczenia są powiązane z numerem zgłoszenia, dlatego są traktowane jako dane osobowe. Podstawą dodatkowego przetwarzania jest osobna, dobrowolna zgoda, art. 6 ust. 1 lit. a RODO. Odmowa nie wpływa na wysłanie zgłoszenia ani dobór pracy. Zgoda nie obejmuje wysyłek reklamowych.

Dane przechodzą przez Cloudflare Worker do Google Apps Script i osobnej zakładki Arkuszy Google; źródło oraz kod kampanii mogą także znaleźć się w powiadomieniu istniejącej zamkniętej grupy Telegram. Odbiorcy, ograniczenia dostępu i transfery międzynarodowe są opisane we właściwych rozdziałach głównej polityki. Pełny Referer ani IP nie są zapisywane do tego celu marketingowego; atrybucja nie korzysta z cookies, localStorage ani sessionStorage.

Oznaczenia i potwierdzenie tego wyboru są przechowywane wraz ze zgłoszeniem nie dłużej niż 6 miesięcy od jego otrzymania. Zgodę na źródło można wycofać niezależnie od zgody na dobór pracy: napisz do Ivan Zdaniekin na ivanz.astarta@gmail.com i podaj numer zgłoszenia, jeżeli go znasz. Po potwierdzeniu żądania oznaczenia są usuwane z zarządzanej zakładki i roboczej kopii dziennika; dalsze przekazywanie ustaje. Jeżeli oznaczenia trafiły już do Telegrama lub zarządzanego eksportu, właściciel odrębnie sprawdza usunięcie tych kopii. Minimalny znacznik UUID wycofania bez oznaczeń pozostaje do planowego usunięcia zgłoszenia, aby zapobiec odtworzeniu. Historia i kopie dostawców podlegają ograniczeniom i procedurom głównej polityki.

## Перед публикацией

Не вставлять текст механически поверх противоречащих ему действующих разделов. Проверить согласованность целей, получателей, Telegram и порядка отзыва в основной политике. Подготовленный UI RU/UK ссылается на `/mypage/privacy/#attribution`; до появления утверждённого раздела включать UI нельзя. Политика остаётся RU/PL, о языке ссылки украинский интерфейс должен сообщать явно.
