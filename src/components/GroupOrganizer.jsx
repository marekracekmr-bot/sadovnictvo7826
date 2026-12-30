import { useEffect, useRef, useState } from "react";
import { supabase } from "../supabase/supabaseClient";
import plants from "../data/plants";
import { isInAnyCategory, isInCategory } from "../data/plantCategories";
import { parseCategories } from "../utils/plantMatching";
import GroupOralTest2 from "./GroupOralTest2";
import { useBackButton } from "../useBackButton";

function GroupOrganizer({ category, goBack }) {

  const [selectedCategories, setSelectedCategories] = useState(
    category ? [category] : []
  );
  const [testType, setTestType] = useState("");
  const [testLimit, setTestLimit] = useState("");
  const [allPlants, setAllPlants] = useState(false);

  // =========================================
  // STAVY PRE SKUPINOVÝ TEST 2 (ÚSTNY NA NOTEBOOKU)
  // =========================================

  const [questionsPerStudent, setQuestionsPerStudent] = useState("2");
  const [studentsText, setStudentsText] = useState("");
  const [oralTest2Active, setOralTest2Active] = useState(false);
  const [oralStudentsList, setOralStudentsList] = useState([]);

  // =========================================
  // HESLO ORGANIZÁTORA
  // =========================================

  const [organizerPassword, setOrganizerPassword] =
    useState("");

  const [roomCode, setRoomCode] = useState(null);
  const [roomId, setRoomId] = useState(null);
  const [room, setRoom] = useState(null);

  const [players, setPlayers] = useState([]);

  const [loading, setLoading] = useState(false);
  const [starting, setStarting] = useState(false);
  const [changingQuestion, setChangingQuestion] =
    useState(false);
  const [finishing, setFinishing] = useState(false);

  const [error, setError] = useState("");

  // Počet nesprávnych odpovedí z predošlých uzavretých kôl
  const [wrongAnswers, setWrongAnswers] =
    useState({});

  // Zabráni dvojitému zápisu tej istej otázky do DB pri prechode na ďalšiu otázku
  const processedAnswersRef =
    useRef(new Set());

  // =========================================
  // KATEGÓRIE
  // =========================================

  const categoryList = [
    {
      value: "vzdyzelene_kry",
      name: "Vždyzelené listnaté kry",
      icon: "🌿"
    },
    {
      value: "popinave",
      name: "Popínavé rastliny",
      icon: "🌱"
    },
    {
      value: "ihlicnany",
      name: "Ihličnany",
      icon: "🌲"
    },
    {
      value: "opadave_stromy",
      name: "Opadavé listnaté stromy",
      icon: "🌳"
    },
    {
      value: "opadave_kry",
      name: "Opadavé listnaté kry",
      icon: "🍂"
    },
    {
      value: "buriny",
      name: "Buriny",
      icon: "☘️"
    },
    {
      value: "crep_kvet_okrasne_listom",
      name: "Črepníkové kvety okrasné listom",
      icon: "🪴"
    },
    {
      value: "crep_kvet_okrasne_kvetom",
      name: "Črepníkové kvety okrasné kvetom",
      icon: "🌸"
    },
    {
      value: "kaktusy",
      name: "Kaktusy",
      icon: "🌵"
    },
    {
      value: "trvalky",
      name: "Trvalky",
      icon: "🌼"
    },
    {
      value: "letnicky",
      name: "Letničky",
      icon: "🌻"
    },
    {
      value: "dvojrocky",
      name: "Dvojročky",
      icon: "🏵️"
    },
    {
      value: "cibuloviny",
      name: "Cibuľoviny a hľuznaté rastliny",
      icon: "🌷"
    },
    {
      value: "bylinky",
      name: "Bylinky",
      icon: "🍃"
    },
    {
      value: "travy_paprade",
      name: "Okrasné trávy a paprade",
      icon: "🌾"
    }
  ];

  const categories = Object.fromEntries(
    categoryList.map((item) => [
      item.value,
      { name: item.name, icon: item.icon }
    ])
  );

  // =========================================
  // RASTLINY VYBRANÝCH KATEGÓRIÍ
  // =========================================

  const activeCategoryKeys = room?.category
    ? parseCategories(room.category)
    : selectedCategories;

  const categoryPlants = plants.filter(
    (plant) =>
      isInAnyCategory(plant, activeCategoryKeys) &&
      Array.isArray(plant.images) &&
      plant.images.length > 0
  );

  function formatCategoriesLabel(keys) {
    if (!keys || keys.length === 0) {
      return "Žiadna vybraná kategória";
    }

    return keys
      .map((key) => {
        const info = categories[key];
        return info ? `${info.icon} ${info.name}` : key;
      })
      .join(", ");
  }

  function updateTestLimitForCategories(nextSelected) {
    if (!allPlants) {
      return;
    }

    const nextCount = plants.filter(
      (plant) =>
        isInAnyCategory(plant, nextSelected) &&
        Array.isArray(plant.images) &&
        plant.images.length > 0
    ).length;

    setTestLimit(nextCount > 0 ? String(nextCount) : "");
  }

  function toggleCategory(catValue) {
    setSelectedCategories((prev) => {
      const exists = prev.includes(catValue);
      const next = exists
        ? prev.filter((item) => item !== catValue)
        : [...prev, catValue];

      updateTestLimitForCategories(next);
      return next;
    });
  }

  function toggleAllCategories() {
    const allSelected =
      selectedCategories.length === categoryList.length;
    const next = allSelected
      ? []
      : categoryList.map((item) => item.value);

    setSelectedCategories(next);
    updateTestLimitForCategories(next);
  }

  // =========================================
  // PARSOVANIE ZOZNAMU ŽIAKOV PRE TEST 2
  // =========================================

  function parseStudentNames(rawText) {
    return String(rawText || "")
      .split(/[\n,;]+/)
      .map((item) => item.trim())
      .filter(Boolean);
  }

  // =========================================
  // NÁHODNÝ KÓD MIESTNOSTI
  // =========================================

  function generateRoomCode() {
    const characters = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let code = "";

    for (let i = 0; i < 4; i++) {
      code += characters.charAt(
        Math.floor(Math.random() * characters.length)
      );
    }

    return code;
  }

  // =========================================
  // VYTVORENIE OTÁZOK
  // =========================================

  function createQuestionData(numberOfQuestions) {
    const shuffled = [...categoryPlants].sort(
      () => Math.random() - 0.5
    );

    const selectedPlants = shuffled.slice(0, numberOfQuestions);

    return selectedPlants.map((plant, index) => ({
      question: index + 1,
      plantId: plant.id
    }));
  }

  // =========================================
  // SPRÁVNA RASTLINA AKTUÁLNEJ OTÁZKY
  // =========================================

  function getCurrentQuestionPlant() {
    if (!room?.question_data) {
      return null;
    }

    const questionNumber = Number(room.current_question || 0);

    if (questionNumber < 1) {
      return null;
    }

    const questions = Array.isArray(room.question_data)
      ? room.question_data
      : [];

    const question = questions[questionNumber - 1];

    if (!question) {
      return null;
    }

    const plantId = question.plantId;

    if (!plantId) {
      return null;
    }

    return (
      plants.find(
        (plant) => String(plant.id) === String(plantId)
      ) || null
    );
  }

  // =========================================
  // NAČÍTANIE MIESTNOSTI
  // =========================================

  async function loadRoom(id) {
    if (!id) {
      return;
    }

    const {
      data,
      error: roomError
    } = await supabase
      .from("shared_test_rooms")
      .select("*")
      .eq("id", id)
      .single();

    if (roomError) {
      console.error("Chyba pri načítaní miestnosti:", roomError);
      return;
    }

    setRoom(data);
  }

  // =========================================
  // NAČÍTANIE HRÁČOV
  // =========================================

  async function loadPlayers(id) {
    if (!id) {
      return;
    }

    const {
      data,
      error: playersError
    } = await supabase
      .from("shared_test_players")
      .select("*")
      .eq("room_id", id)
      .order("joined_at", {
        ascending: true
      });

    if (playersError) {
      console.error("Chyba pri načítaní hráčov:", playersError);
      return;
    }

    setPlayers(data || []);
  }

  // =========================================
  // REALTIME + ZÁLOŽNÝ POLLING – HRÁČI A MIESTNOSŤ
  // =========================================

  useEffect(() => {
    if (!roomId) {
      return;
    }

    loadRoom(roomId);
    loadPlayers(roomId);

    const playersChannel = supabase
      .channel(`shared-test-players-${roomId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "shared_test_players",
          filter: `room_id=eq.${roomId}`
        },
        (payload) => {
          if (payload.eventType === "UPDATE" && payload.new) {
            setPlayers((prev) =>
              prev.map((p) =>
                p.id === payload.new.id ? payload.new : p
              )
            );
          } else {
            loadPlayers(roomId);
          }
        }
      )
      .subscribe();

    const roomChannel = supabase
      .channel(`shared-test-room-${roomId}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "shared_test_rooms",
          filter: `id=eq.${roomId}`
        },
        (payload) => {
          setRoom(payload.new);
        }
      )
      .subscribe();

    const fallbackInterval = setInterval(() => {
      loadPlayers(roomId);
    }, 1000);

    return () => {
      clearInterval(fallbackInterval);
      supabase.removeChannel(playersChannel);
      supabase.removeChannel(roomChannel);
    };
  }, [roomId]);

  // =========================================
  // VYTVORENIE MIESTNOSTI (TEST 1) ALEBO SPUSTENIE TESTU 2
  // =========================================

  async function createRoom() {
    setError("");

    if (!organizerPassword.trim()) {
      setError("Zadaj heslo organizátora.");
      return;
    }

    setLoading(true);

    try {
      const {
        data: passwordCorrect,
        error: passwordError
      } = await supabase.rpc("check_organizer_password", {
        input_password: organizerPassword.trim()
      });

      if (passwordError) {
        throw passwordError;
      }

      if (passwordCorrect !== true) {
        setError("Nesprávne heslo organizátora.");
        return;
      }

      if (selectedCategories.length === 0) {
        setError("Vyber aspoň jednu kategóriu.");
        return;
      }

      if (!testType) {
        setError("Vyber typ testu.");
        return;
      }

      if (categoryPlants.length === 0) {
        setError("Na vybraných kategóriách sa ešte pracuje, zatiaľ v nich nie sú rastliny.");
        return;
      }

      // =======================================
      // ŠPECIÁLNY REŽIM PRE TEST 2 (ÚSTNY NA NOTEBOOKU)
      // =======================================

      if (testType === "2") {
        const parsedNames = parseStudentNames(studentsText);
        if (parsedNames.length === 0) {
          setError("Zadaj aspoň jedného žiaka do zoznamu.");
          return;
        }

        const perStudent = Number(questionsPerStudent);
        if (!perStudent || perStudent < 1) {
          setError("Zadaj platný počet otázok pre každého žiaka (min. 1).");
          return;
        }

        setOralStudentsList(parsedNames);
        setOralTest2Active(true);
        return;
      }

      // =======================================
      // ŠTANDARDNÁ MIESTNOSŤ CEZ SUPABASE (TEST 1)
      // =======================================

      if (!allPlants && !testLimit) {
        setError("Vyber počet rastlín.");
        return;
      }

      const numberOfQuestions = allPlants
        ? categoryPlants.length
        : Number(testLimit);

      if (
        numberOfQuestions < 1 ||
        numberOfQuestions > categoryPlants.length
      ) {
        setError(
          `Počet musí byť od 1 do ${categoryPlants.length}.`
        );
        return;
      }

      let code = generateRoomCode();
      let codeExists = true;

      while (codeExists) {
        const {
          data,
          error: checkError
        } = await supabase
          .from("shared_test_rooms")
          .select("id")
          .eq("room_code", code)
          .maybeSingle();

        if (checkError) {
          throw checkError;
        }

        if (!data) {
          codeExists = false;
        } else {
          code = generateRoomCode();
        }
      }

      const questionData = createQuestionData(numberOfQuestions);

      const {
        data,
        error: insertError
      } = await supabase
        .from("shared_test_rooms")
        .insert([
          {
            room_code: code,
            category: selectedCategories.join(","),
            test_type: Number(testType),
            total_questions: numberOfQuestions,
            current_question: 0,
            status: "waiting",
            question_data: questionData
          }
        ])
        .select()
        .single();

      if (insertError) {
        throw insertError;
      }

      setWrongAnswers({});
      processedAnswersRef.current = new Set();

      setRoomCode(data.room_code);
      setRoomId(data.id);
      setRoom(data);
      setPlayers([]);
    } catch (err) {
      console.error("Chyba pri vytváraní miestnosti:", err);
      setError(
        "Miestnosť sa nepodarilo vytvoriť. " +
        (err?.message || "")
      );
    } finally {
      setLoading(false);
    }
  }

  // =========================================
  // SPUSTENIE TESTU
  // =========================================

  async function startTest() {
    if (!roomId) {
      return;
    }

    if (players.length === 0) {
      setError("Najprv sa musí pripojiť aspoň jeden hráč.");
      return;
    }

    setError("");
    setStarting(true);

    try {
      const {
        data,
        error: updateError
      } = await supabase
        .from("shared_test_rooms")
        .update({
          status: "running",
          current_question: 1,
          started_at: new Date().toISOString()
        })
        .eq("id", roomId)
        .select()
        .single();

      if (updateError) {
        throw updateError;
      }

      setWrongAnswers({});
      processedAnswersRef.current = new Set();
      setRoom(data);
    } catch (err) {
      console.error("Chyba pri spúšťaní testu:", err);
      setError(
        "Test sa nepodarilo spustiť. " +
        (err?.message || "")
      );
    } finally {
      setStarting(false);
    }
  }

  // =========================================
  // VYHODNOTENIE AKTUÁLNEJ OTÁZKY DO DATABÁZY
  // =========================================

  async function evaluateCurrentQuestion() {
    const currentQuestion = Number(room?.current_question || 0);

    const questions = Array.isArray(room?.question_data)
      ? room.question_data
      : [];

    const currentQuestionData = questions[currentQuestion - 1];
    const correctPlantId = currentQuestionData?.plantId;

    if (currentQuestion < 1 || !correctPlantId) {
      return;
    }

    for (const player of players) {
      const answerKey = `${player.id}-${currentQuestion}`;

      if (processedAnswersRef.current.has(answerKey)) {
        continue;
      }

      processedAnswersRef.current.add(answerKey);

      if (!player.answered) {
        setWrongAnswers((previous) => ({
          ...previous,
          [player.id]: (previous[player.id] || 0) + 1
        }));
        continue;
      }

      const isCorrect =
        String(player.current_answer) === String(correctPlantId);

      if (isCorrect) {
        const newScore = Number(player.score || 0) + 1;

        const {
          data,
          error
        } = await supabase
          .from("shared_test_players")
          .update({
            score: newScore
          })
          .eq("id", player.id)
          .select()
          .single();

        if (error) {
          console.error("Chyba pri zvýšení skóre:", error);
          continue;
        }

        setPlayers((previous) =>
          previous.map((p) => (p.id === data.id ? data : p))
        );
      } else {
        setWrongAnswers((previous) => ({
          ...previous,
          [player.id]: (previous[player.id] || 0) + 1
        }));
      }
    }
  }

  // =========================================
  // ĎALŠIA OTÁZKA
  // =========================================

  async function nextQuestion() {
    if (!roomId || !room) {
      return;
    }

    const currentQuestion = Number(room.current_question || 0);
    const totalQuestions = Number(room.total_questions || 0);

    if (currentQuestion < 1 || currentQuestion > totalQuestions) {
      return;
    }

    setError("");
    setChangingQuestion(true);

    try {
      await evaluateCurrentQuestion();

      if (currentQuestion >= totalQuestions) {
        return;
      }

      const { error: resetError } = await supabase
        .from("shared_test_players")
        .update({
          current_answer: null,
          answered: false,
          finished: false
        })
        .eq("room_id", roomId);

      if (resetError) {
        throw resetError;
      }

      const nextQuestionNumber = currentQuestion + 1;

      const {
        data,
        error: updateError
      } = await supabase
        .from("shared_test_rooms")
        .update({
          current_question: nextQuestionNumber
        })
        .eq("id", roomId)
        .select()
        .single();

      if (updateError) {
        throw updateError;
      }

      setRoom(data);
    } catch (err) {
      console.error("Chyba pri prechode na ďalšiu otázku:", err);
      setError(
        "Nepodarilo sa prejsť na ďalšiu otázku. " +
        (err?.message || "")
      );
    } finally {
      setChangingQuestion(false);
    }
  }

  // =========================================
  // UKONČENIE TESTU
  // =========================================

  async function finishTest() {
    if (!roomId || !room) {
      return;
    }

    setError("");
    setFinishing(true);

    try {
      const {
        data,
        error: updateError
      } = await supabase
        .from("shared_test_rooms")
        .update({
          status: "finished",
          finished_at: new Date().toISOString()
        })
        .eq("id", roomId)
        .select()
        .single();

      if (updateError) {
        throw updateError;
      }

      setRoom(data);
    } catch (err) {
      console.error("Chyba pri ukončení testu:", err);
      setError(
        "Test sa nepodarilo ukončiť. " +
        (err?.message || "")
      );
    } finally {
      setFinishing(false);
    }
  }

  // =========================================
  // STAV TESTU
  // =========================================

  const currentQuestion = Number(room?.current_question || 0);
  const totalQuestions = Number(room?.total_questions || 0);
  const currentQuestionPlant = getCurrentQuestionPlant();

  const answeredPlayers = players.filter(
    (player) =>
      player.answered || Number(player.current_answer || 0) > 0
  ).length;

  const finishedPlayers = players.filter(
    (player) =>
      Boolean(player.finished) ||
      (totalQuestions > 0 &&
        Number(player.current_answer || 0) >= totalQuestions)
  ).length;

  const testRunning = room?.status === "running";
  const testFinished = room?.status === "finished";

  // =========================================
  // OKAMŽITÝ PREPOČET SKÓRE, PERCENTA A MENA
  // =========================================

  function getPlayerScoreText(player) {
    const total = totalQuestions;

    const answeredCount = Math.min(
      total,
      Math.max(0, Number(player.current_answer || 0))
    );

    const correct = Math.min(
      answeredCount,
      Math.max(0, Number(player.score || 0))
    );

    const wrong = Math.max(0, answeredCount - correct);

    const percentage =
      answeredCount > 0
        ? Math.round((correct / answeredCount) * 100)
        : 0;

    const isDone =
      Boolean(player.finished) ||
      (total > 0 && answeredCount >= total);

    return {
      correct,
      wrong,
      answeredCount,
      total,
      percentage,
      isDone
    };
  }

  function formatPlayerName(name) {
    return String(name || "").trim().slice(0, 8);
  }

  // Zoradenie hráčov od najlepšieho podľa percentuálnej úspešnosti
  const sortedPlayers = [...players].sort((a, b) => {
    const scoreA = getPlayerScoreText(a);
    const scoreB = getPlayerScoreText(b);

    if (scoreB.percentage !== scoreA.percentage) {
      return scoreB.percentage - scoreA.percentage;
    }

    if (scoreB.correct !== scoreA.correct) {
      return scoreB.correct - scoreA.correct;
    }

    if (scoreA.wrong !== scoreB.wrong) {
      return scoreA.wrong - scoreB.wrong;
    }

    return 0;
  });

  const topPlayer =
    sortedPlayers.length > 0 ? sortedPlayers[0] : null;
  const topPlayerScore =
    topPlayer ? getPlayerScoreText(topPlayer) : null;

  // Systémové tlačidlo späť na mobile
  useBackButton(oralTest2Active, () => setOralTest2Active(false));

  // =========================================
  // AKTÍVNY ÚSTNY TEST 2 NA NOTEBOOKU
  // =========================================

  if (oralTest2Active) {
    return (
      <GroupOralTest2
        selectedCategories={selectedCategories}
        questionsPerStudent={Number(questionsPerStudent)}
        studentNames={oralStudentsList}
        goBack={() => setOralTest2Active(false)}
      />
    );
  }

  // =========================================
  // ORGANIZÁTOR – ČAKÁREŇ / TEST 1
  // =========================================

  if (roomCode) {
    return (
      <div className="app">
        <h1>👑 Organizátor testu</h1>

        <h2 style={{ fontSize: "1.15rem", lineHeight: 1.4 }}>
          {formatCategoriesLabel(activeCategoryKeys)}
        </h2>

        <div
          style={{
            margin: "15px auto",
            padding: "16px",
            maxWidth: "520px",
            border: "2px solid #ccc",
            borderRadius: "12px",
            background: "#fff"
          }}
        >
          <p style={{ margin: "4px 0" }}>
            Kód spoločného testu:
          </p>

          <div
            style={{
              fontSize: "40px",
              fontWeight: "bold",
              letterSpacing: "8px",
              margin: "8px 0"
            }}
          >
            {roomCode}
          </div>

          <hr />

          <p style={{ margin: "4px 0" }}>
            <strong>Test:</strong> Test {testType} &nbsp;|&nbsp;
            <strong>Otázky:</strong>{" "}
            {room?.total_questions ||
              (allPlants ? categoryPlants.length : testLimit)}
          </p>

          {/* =================================
              AKTUÁLNA OTÁZKA
              ================================= */}

          {testRunning && (
            <>
              <hr />

              <h2 style={{ margin: "8px 0" }}>
                📝 Priebeh testu
              </h2>

              <div
                style={{
                  margin: "10px 0",
                  padding: "10px 12px",
                  border: "2px solid #4caf50",
                  borderRadius: "10px",
                  fontSize: "15px",
                  display: "flex",
                  flexDirection: "column",
                  gap: "4px"
                }}
              >
                <div>
                  Odpovedalo:{" "}
                  <strong>{answeredPlayers}</strong>{" "}
                  z{" "}
                  <strong>{players.length}</strong>
                </div>
                <div>
                  Dokončilo test:{" "}
                  <strong>{finishedPlayers}</strong>{" "}
                  z{" "}
                  <strong>{players.length}</strong>
                </div>
              </div>

              <button
                onClick={finishTest}
                disabled={finishing}
                style={{
                  fontSize: "16px",
                  padding: "10px 20px",
                  marginTop: "6px"
                }}
              >
                {finishing
                  ? "⏳ Ukončujem..."
                  : "🏁 Ukončiť test"}
              </button>
            </>
          )}

          {/* =================================
              TEST UKONČENÝ
              ================================= */}

          {testFinished && (
            <>
              <hr />

              <h2>🏁 Test je ukončený</h2>

              <h3>👥 Výsledky hráčov</h3>

              <div
                style={{
                  marginTop: "10px",
                  display: "flex",
                  flexDirection: "column",
                  gap: "4px"
                }}
              >
                {sortedPlayers.map((player, index) => {
                  const score = getPlayerScoreText(player);

                  return (
                    <div
                      key={player.id}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        padding: "6px 10px",
                        border: "1px solid #ccc",
                        borderRadius: "6px",
                        background: "#f5f5f5",
                        fontSize: "15px"
                      }}
                    >
                      <strong>
                        {index + 1}. {formatPlayerName(player.name)}
                      </strong>

                      <span>
                        <span
                          style={{
                            color: "green",
                            fontWeight: "bold"
                          }}
                        >
                          {score.correct}
                        </span>
                        {" / "}
                        <span
                          style={{
                            color: "red",
                            fontWeight: "bold"
                          }}
                        >
                          {score.wrong}
                        </span>
                        {" / "}
                        <strong>{score.total}</strong>
                        {" "}
                        <span style={{ color: "#333", fontWeight: "bold" }}>
                          ({score.percentage} %)
                        </span>
                      </span>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {/* =================================
              ČAKÁREŇ
              ================================= */}

          {!testRunning && !testFinished && (
            <>
              <hr />

              <h3 style={{ margin: "8px 0" }}>
                👥 Pripojení hráči: {players.length}
              </h3>

              {players.length === 0 ? (
                <div>
                  <p>⏳ Zatiaľ sa nepripojil žiadny hráč.</p>
                </div>
              ) : (
                <div
                  style={{
                    marginTop: "10px",
                    display: "flex",
                    flexDirection: "column",
                    gap: "4px"
                  }}
                >
                  {sortedPlayers.map((player, index) => {
                    const score = getPlayerScoreText(player);

                    return (
                      <div
                        key={player.id}
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          padding: "6px 10px",
                          border: "1px solid #ccc",
                          borderRadius: "6px",
                          background: "#f5f5f5",
                          fontSize: "15px"
                        }}
                      >
                        <strong>
                          {index + 1}. {formatPlayerName(player.name)}
                        </strong>

                        <span>
                          <span
                            style={{
                              color: "green",
                              fontWeight: "bold"
                            }}
                          >
                            {score.correct}
                          </span>
                          {" / "}
                          <span
                            style={{
                              color: "red",
                              fontWeight: "bold"
                            }}
                          >
                            {score.wrong}
                          </span>
                          {" / "}
                          <strong>{score.total}</strong>
                          {" "}
                          <span style={{ color: "#333", fontWeight: "bold" }}>
                            ({score.percentage} %)
                          </span>
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}

              {error && (
                <p
                  style={{
                    color: "red",
                    fontWeight: "bold"
                  }}
                >
                  {error}
                </p>
              )}

              <br />

              <button
                onClick={startTest}
                disabled={starting || players.length === 0}
                style={{
                  fontSize: "18px",
                  padding: "12px 24px"
                }}
              >
                {starting ? "⏳ Spúšťam test..." : "🚀 Spustiť test"}
              </button>
            </>
          )}

          {/* =================================
              HRÁČI POČAS TESTU (HUSTÝ ZOZNAM)
              ================================= */}

          {testRunning && (
            <div
              style={{
                marginTop: "14px",
                textAlign: "left"
              }}
            >
              <hr />

              {topPlayer && (
                <div
                  style={{
                    margin: "10px 0 12px",
                    padding: "10px 12px",
                    borderRadius: "10px",
                    background: "#fff8e1",
                    border: "2px solid #fbc02d",
                    textAlign: "center",
                    fontSize: "20px",
                    fontWeight: "bold",
                    color: "#333",
                    lineHeight: 1.35
                  }}
                >
                  ⭐ Najväčšia hviezda skupiny je:{" "}
                  <span style={{ color: "#d84315", fontSize: "23px" }}>
                    {topPlayerScore && topPlayerScore.answeredCount > 0
                      ? formatPlayerName(topPlayer.name)
                      : "zatiaľ nikto"}
                  </span>
                </div>
              )}

              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "4px"
                }}
              >
                {sortedPlayers.map((player, index) => {
                  const score = getPlayerScoreText(player);

                  return (
                    <div
                      key={player.id}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        padding: "5px 10px",
                        border: score.isDone
                          ? "1px solid #66bb6a"
                          : score.answeredCount > 0
                            ? "1px solid #90caf9"
                            : "1px solid #ccc",
                        borderRadius: "6px",
                        background: score.isDone
                          ? "#c8e6c9"
                          : score.answeredCount > 0
                            ? "#e3f2fd"
                            : "#f5f5f5",
                        fontSize: "15px",
                        lineHeight: "1.2"
                      }}
                    >
                      <strong>
                        {index + 1}. {formatPlayerName(player.name)}
                      </strong>

                      <span>
                        <span
                          style={{
                            color: "#555",
                            marginRight: "8px",
                            fontSize: "13px"
                          }}
                        >
                          {score.isDone
                            ? "✅ Hotovo"
                            : `${score.answeredCount}/${score.total}`}
                        </span>
                        <span
                          style={{
                            color: "#1b5e20",
                            fontWeight: "bold"
                          }}
                        >
                          {score.correct}
                        </span>
                        {" / "}
                        <span
                          style={{
                            color: "#b71c1c",
                            fontWeight: "bold"
                          }}
                        >
                          {score.wrong}
                        </span>
                        {" / "}
                        <strong>{score.total}</strong>
                        {" "}
                        <span style={{ color: "#222", fontWeight: "bold" }}>
                          ({score.percentage} %)
                        </span>
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {error && (testRunning || testFinished) && (
            <p
              style={{
                color: "red",
                fontWeight: "bold"
              }}
            >
              {error}
            </p>
          )}
        </div>

        <button onClick={goBack}>
          ⬅ Späť
        </button>
      </div>
    );
  }

  // =========================================
  // VYTVORENIE TESTU
  // =========================================

  const parsedStudentCount = parseStudentNames(studentsText).length;
  const perStudentNum = Math.max(0, Number(questionsPerStudent) || 0);

  return (
    <div className="app">
      <h1>👑 Organizátor testu</h1>

      <p>Nastav spoločný test:</p>

      {/* ===================================
          VÝBER KATEGÓRIÍ
          =================================== */}

      <div
        style={{
          margin: "15px auto",
          padding: "14px 16px",
          maxWidth: "460px",
          border: "1px solid #ccc",
          borderRadius: "10px",
          background: "#fff",
          textAlign: "left"
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: "10px",
            gap: "10px",
            flexWrap: "wrap"
          }}
        >
          <strong>Vyber kategórie:</strong>
          <button
            type="button"
            onClick={toggleAllCategories}
            style={{
              fontSize: "13px",
              padding: "5px 10px"
            }}
          >
            {selectedCategories.length === categoryList.length
              ? "Zrušiť výber"
              : "Vybrať všetky"}
          </button>
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "8px"
          }}
        >
          {categoryList.map((item) => {
            const count = plants.filter(
              (plant) => isInCategory(plant, item.value)
            ).length;
            const checked = selectedCategories.includes(item.value);

            return (
              <label
                key={item.value}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                  cursor: "pointer",
                  fontSize: "15px"
                }}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleCategory(item.value)}
                />
                <span>
                  {item.icon} {item.name}{" "}
                  <small style={{ color: "#666" }}>
                    ({count} rastlín)
                  </small>
                </span>
              </label>
            );
          })}
        </div>

        <p
          style={{
            margin: "10px 0 0",
            fontSize: "14px",
            color: "#444"
          }}
        >
          Vybraných rastlín spolu:{" "}
          <strong>{categoryPlants.length}</strong>
        </p>
      </div>

      {/* ===================================
          VÝBER TYPU TESTU
          =================================== */}

      <h3>Vyber test:</h3>

      <div className="test-list">
        <button
          onClick={() => setTestType("1")}
          style={{
            border: testType === "1" ? "2px solid #2e7d32" : "1px solid #ccc",
            background: testType === "1" ? "#e8f5e9" : "#fff"
          }}
        >
          🌿 Test 1
        </button>

        <button
          onClick={() => setTestType("2")}
          style={{
            border: testType === "2" ? "2px solid #2e7d32" : "1px solid #ccc",
            background: testType === "2" ? "#e8f5e9" : "#fff"
          }}
        >
          🌱 Test 2
        </button>

        <button
          onClick={() => setTestType("3")}
          style={{
            border: testType === "3" ? "2px solid #2e7d32" : "1px solid #ccc",
            background: testType === "3" ? "#e8f5e9" : "#fff"
          }}
        >
          🌳 Test 3
        </button>

        <button
          onClick={() => setTestType("4")}
          style={{
            border: testType === "4" ? "2px solid #2e7d32" : "1px solid #ccc",
            background: testType === "4" ? "#e8f5e9" : "#fff"
          }}
        >
          🪴 Test 4
        </button>
      </div>

      {testType && (
        <p>
          Vybraný test: <strong>Test {testType}</strong>
        </p>
      )}

      {/* ===================================
          NASTAVENIA PODĽA TYPU TESTU
          =================================== */}

      {testType === "2" ? (
        <div
          style={{
            margin: "15px auto",
            padding: "14px 16px",
            maxWidth: "460px",
            border: "1px solid #4caf50",
            borderRadius: "10px",
            background: "#fff",
            textAlign: "left"
          }}
        >
          <p style={{ margin: "0 0 6px", fontWeight: "bold" }}>
            Počet otázok pre každého jedného žiaka:
          </p>
          <input
            type="number"
            min="1"
            max="50"
            value={questionsPerStudent}
            onChange={(e) => setQuestionsPerStudent(e.target.value)}
            style={{
              fontSize: "16px",
              padding: "8px",
              width: "120px",
              marginBottom: "14px"
            }}
          />

          <p style={{ margin: "0 0 6px", fontWeight: "bold" }}>
            Zoznam žiakov (každé meno na nový riadok alebo oddelené čiarkou):
          </p>
          <textarea
            rows={6}
            placeholder={"Napr.\nJakub\nLucia\nMatej\nKlára"}
            value={studentsText}
            onChange={(e) => setStudentsText(e.target.value)}
            style={{
              width: "100%",
              boxSizing: "border-box",
              fontSize: "16px",
              padding: "10px",
              borderRadius: "8px",
              border: "1px solid #ccc",
              fontFamily: "Arial, sans-serif"
            }}
          />
          <p style={{ margin: "6px 0 0", fontSize: "14px", color: "#444" }}>
            Zadaných žiakov: <strong>{parsedStudentCount}</strong>
            {parsedStudentCount > 0 && perStudentNum > 0 && (
              <>
                {" "}
                &nbsp;|&nbsp; Každý žiak dostane:{" "}
                <strong>
                  {perStudentNum}{" "}
                  {perStudentNum === 1
                    ? "otázku"
                    : perStudentNum >= 2 && perStudentNum <= 4
                      ? "otázky"
                      : "otázok"}
                </strong>
              </>
            )}
          </p>
        </div>
      ) : (
        <>
          <p>Koľko rastlín bude v teste?</p>

          <input
            type="number"
            min="1"
            max={Math.max(1, categoryPlants.length)}
            value={testLimit}
            disabled={allPlants}
            onChange={(e) => {
              setTestLimit(e.target.value);
              setAllPlants(false);
            }}
          />

          <div style={{ margin: "15px 0" }}>
            <label>
              <input
                type="checkbox"
                checked={allPlants}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setAllPlants(checked);

                  if (checked) {
                    setTestLimit(categoryPlants.length);
                  } else {
                    setTestLimit("");
                  }
                }}
              />
              {" "}
              Všetky rastliny
            </label>
          </div>
        </>
      )}

      {/* ===================================
          HESLO ORGANIZÁTORA
          =================================== */}

      <p>
        <strong>Heslo organizátora:</strong>
      </p>

      <input
        type="password"
        value={organizerPassword}
        onChange={(e) => setOrganizerPassword(e.target.value)}
        placeholder="Zadaj heslo"
        autoComplete="off"
        style={{
          fontSize: "18px",
          padding: "10px",
          width: "280px",
          maxWidth: "90%"
        }}
      />

      <p
        style={{
          fontSize: "14px",
          color: "#666"
        }}
      >
        Heslo sa overí cez Supabase.
      </p>

      {error && (
        <p
          style={{
            color: "red",
            fontWeight: "bold"
          }}
        >
          {error}
        </p>
      )}

      <br />

      <button
        onClick={createRoom}
        disabled={loading}
      >
        {loading
          ? "⏳ Overujem..."
          : testType === "2"
            ? "🚀 Spustiť Test 2"
            : "🚀 Vytvoriť spoločný test"}
      </button>

      <br />
      <br />

      <button onClick={goBack}>
        ⬅ Späť
      </button>
    </div>
  );
}

export default GroupOrganizer;