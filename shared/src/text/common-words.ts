/**
 * A small English word list.
 *
 * Two uses, both of which need words that belong to nobody: deciding whether a
 * word that came out of text recognition is real, and supplying practice
 * distractors when a reader's own library has nothing similar enough to the
 * word being practised.
 *
 * Deliberately small and bundled rather than fetched: OCR runs in the browser
 * and has to keep working offline, and a full dictionary would weigh more than
 * the rest of the application. Words the passage itself uses more than once are
 * added at runtime, which covers names and subject vocabulary that no general
 * list would have.
 */
const WORDS = `
a about above across after again against all almost alone along already also although always among
an and another answer any anyone anything appear are area around as ask at away back bad be became
because become been before began begin behind being believe below beside best better between big
body book both boy bring brought build built but by call came can cannot car care carry case cause
central centre century certain change child children choose city class clear close cloud cold come
common community company complete consider continue control could country course cover create cup
current cut dark data day deal decide deep describe design develop did die difference different
difficult do does done door down draw drop dry during each early earth easy eat effect either end
enough enter even evening ever every example experience explain eye face fact fall family far
father feel few field figure fill final find fine fire first fish five floor follow food foot for
force form found four free friend from front full game gas gave general get girl give glass go
good got govern great green ground group grow had hair half hand happen hard has have he head hear
heart heat heavy help her here high him his hold home hope horse hot hour house how however human
hundred idea if important in include increase indeed information inside instead interest into is
it its job join just keep kind king knew know land language large last late later laugh law lay
lead learn leave left less let letter level lie life light like line list listen little live local
long look lose lot love low made main make man many mark match material matter may mean measure
meet member men might mile milk mind minute miss modern moment money month moon more morning most
mother mountain move much music must name nation natural near need never new news next night no
north not note nothing notice now number object observe of off office often oil old on once one
only open or order other our out over own page paper part particular pass past people perhaps
period person picture piece place plan plant play please point poor position possible power
practice prepare present press pretty probably problem produce product provide public pull purpose
put quality question quick quiet quite race rain raise ran rather reach read ready real reason
receive record red region remain remember report represent require rest result return rich right
river road rock room round rule run said same saw say school science sea season second see seem
sell send sense sentence separate serious serve service set several shall shape share she ship
short should show side sign similar simple since sing single sir sister sit six size sky sleep
slow small smile snow so social society some something sometimes son song soon sort sound south
space speak special speed spring stand star start state stay step still stop story straight
street strong student study subject such sudden suggest summer sun support sure surface system
table take talk teach teacher team tell ten term test than that the their them themselves then
there these they thing think third this those though thought thousand three through time to today
together told too took top total toward town trade train travel tree true try turn two type under
understand until up upon us use usual value various very view village visit voice wait walk wall
want war warm was watch water way we wear weather week weight well went were west what when where
whether which while white who whole why wide wife wild will wind window winter wish with within
without woman women wonder wood word work world would write written wrong year yes yet you young
your
condensation evaporation precipitation cycle vapour vapor ocean oceans lake lakes cloud clouds
rain sleet hail snow surface warms rises cools gathers drops heavy enough soaks ground rivers
military history empire founded central grandson ruled almost fifty expanded northern india
reform religions trade cities arts court supported interest known
accessibility reading dyslexia text speech practice progress document settings account
`;

export const COMMON_WORDS: ReadonlySet<string> = new Set(
  WORDS.split(/\s+/)
    .map((word) => word.trim().toLowerCase())
    .filter((word) => word.length > 0),
);
