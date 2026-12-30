import { useEffect, useRef, useState } from "react";
import { supabase } from "../supabase/supabaseClient";
import plants from "../data/plants";
import { isInAnyCategory } from "../data/plantCategories";
import GroupOrganizer from "./GroupOrganizer";
import { validateCleanText } from "../utils/profanityFilter";
import { useBackButton } from "../useBackButton";
import {
  parseCategories,
  pickSmartOptions
} from "../utils/plantMatching";

function SharedTest({ category, goBack }) {

  const [mode, setMode] = useState(null);

  const [name, setName] = useState("");
  const [roomCode, setRoomCode] = useState("");

  const [room, setRoom] = useState(null);
  const [player, setPlayer] = useState(null);

  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  // =========================================
  // TEST 1 – STAV HRÁČA
  // =========================================

  const [options, setOptions] = useState([]);
  const [photoIndex, setPhotoIndex] = useState(0);
  const [answerResult, setAnswerResult] = useState(null);
  const [testStartTime, setTestStartTime] = useState(null);
  const [testTime, setTestTime] = useState(0);
  const [localQuestion, setLocalQuestion] = useState(1);
  const [localFinished, setLocalFinished] = useState(false);

  const nextQuestionTimerRef = useRef(null);
  const preparedQuestionRef = useRef(null);

  // =========================================
  // KATEGÓRIE
  // =========================================

  const categories = {
    vzdyzelene_kry: {
      name: "Vždyzelené listnaté kry",
      icon: "🌿"
    },

    popinave: {
      name: "Popínavé rastliny",
      icon: "🌱"
    },

    ihlicnany: {
      name: "Ihličnany",
      icon: "🌲"
    },

    opadave_stromy: {
      name: "Opadavé listnaté stromy",
      icon: "🌳"
    },

    opadave_kry: {
      name: "Opadavé listnaté kry",
      icon: "🍂"
    },

    buriny: {
      name: "Buriny",
      icon: "☘️"
    },

    crep_kvet_okrasne_listom: {
      name: "Črepníkové kvety okrasné listom",
      icon: "🪴"
    },

    crep_kvet_okrasne_kvetom: {
      name: "Črepníkové kvety okrasné kvetom",
      icon: "🌸"
    },

    kaktusy: {
      name: "Kaktusy",
      icon: "🌵"
    },

    trvalky: {
      name: "Trvalky",
      icon: "🌼"
    },

    letnicky: {
      name: "Letničky",
      icon: "🌻"
    },

    dvojrocky: {
      name: "Dvojročky",
      icon: "🏵️"
    },

    cibuloviny: {
      name: "Cibuľoviny a hľuznaté rastliny",
      icon: "🌷"
    },

    bylinky: {
      name: "Bylinky",
      icon: "🍃"
    },

    travy_paprade: {
      name: "Okrasné trávy a paprade",
      icon: "🌾"
    }
  };

  // =========================================
  // POMOCNÁ FUNKCIA PRE QUESTION_DATA
  // =========================================

  function getParsedQuestions(roomObj) {
    if (!roomObj?.question_data) {
      return [];
    }

    if (Array.isArray(roomObj.question_data)) {
      return roomObj.question_data;
    }

    if (typeof roomObj.question_data === "string") {
      try {
        const parsed = JSON.parse(roomObj.question_data);
        return Array.isArray(parsed) ? parsed : [];
      } catch {
        return [];
      }
    }

    return [];
  }

  // =========================================
  // AKTUÁLNA RASTLINA
  // =========================================

  function getCurrentPlant() {
    const questions = getParsedQuestions(room);

    if (questions.length === 0) {
      return null;
    }

    const currentQuestion = Number(localQuestion || 0);

    if (currentQuestion < 1) {
      return null;
    }

    const question = questions[currentQuestion - 1];
    const targetId = question?.plantId || question?.correctPlantId;

    if (!targetId) {
      return null;
    }

    return (
      plants.find(
        (plant) => String(plant.id) === String(targetId)
      ) || null
    );
  }

  // =========================================
  // VYTVORENIE 4 MOŽNOSTÍ
  // =========================================

  function createOptions(correctPlant) {
    if (!correctPlant) {
      setOptions([]);
      return;
    }

    const roomCategoryKeys = parseCategories(room?.category);

    // Berieme iba rastliny, ktoré majú aspoň jeden obrázok
    let categoryPlants = plants.filter(
      (plant) =>
        isInAnyCategory(plant, roomCategoryKeys) &&
        Array.isArray(plant.images) &&
        plant.images.length > 0
    );

    // Záložný pool, ak by v kategórii bolo menej ako 4 rastliny s obrázkami
    if (categoryPlants.length < 4) {
      const extraPlants = plants.filter(
        (plant) =>
          !categoryPlants.some((cp) => String(cp.id) === String(plant.id)) &&
          Array.isArray(plant.images) &&
          plant.images.length > 0
      );
      categoryPlants = [...categoryPlants, ...extraPlants];
    }

    const result = pickSmartOptions(
      correctPlant,
      categoryPlants,
      4
    );

    setOptions(result);
  }

  // =========================================
  // PRIPOJENIE HRÁČA
  // =========================================

  async function joinRoom() {
    const trimmedName = name.trim().slice(0, 8);

    if (!trimmedName) {
      setMessage("Zadaj svoje meno.");
      return;
    }

    const nameError = validateCleanText(trimmedName, "Meno");
    if (nameError) {
      setMessage(nameError);
      return;
    }

    if (!roomCode.trim()) {
      setMessage("Zadaj kód miestnosti.");
      return;
    }

    setMessage("");
    setLoading(true);

    try {
      const {
        data: roomData,
        error: roomError
      } = await supabase
        .from("shared_test_rooms")
        .select("*")
        .eq(
          "room_code",
          roomCode.trim().toUpperCase()
        )
        .maybeSingle();

      if (roomError) {
        throw roomError;
      }

      if (!roomData) {
        setMessage("Miestnosť s týmto kódom neexistuje.");
        return;
      }

      if (roomData.status === "finished") {
        setMessage("Tento test už bol ukončený.");
        return;
      }

      if (Number(roomData.test_type) !== 1) {
        setMessage("Spoločný Test 2, 3 a 4 zatiaľ nie sú upravené.");
        return;
      }

      const {
        data: existingPlayer,
        error: existingError
      } = await supabase
        .from("shared_test_players")
        .select("*")
        .eq("room_id", roomData.id)
        .eq("name", trimmedName)
        .order("joined_at", {
          ascending: true
        })
        .limit(1)
        .maybeSingle();

      if (existingError) {
        throw existingError;
      }

      let playerData = existingPlayer;

      if (!playerData) {
        const {
          data: insertedPlayer,
          error: playerError
        } = await supabase
          .from("shared_test_players")
          .insert([
            {
              room_id: roomData.id,
              name: trimmedName,
              score: 0,
              current_answer: "0",
              answered: false,
              finished: false
            }
          ])
          .select()
          .single();

        if (playerError) {
          throw playerError;
        }

        playerData = insertedPlayer;
      }

      const totalQuestions = Number(roomData.total_questions || 1);
      const answeredCount = Math.max(0, Number(playerData.current_answer || 0));
      const resumeQuestion = Math.min(totalQuestions, answeredCount + 1);
      const alreadyDone =
        Boolean(playerData.finished) ||
        answeredCount >= totalQuestions;

      preparedQuestionRef.current = null;
      setRoom(roomData);
      setPlayer(playerData);
      setLocalQuestion(resumeQuestion);
      setLocalFinished(alreadyDone);
      setAnswerResult(null);
      setOptions([]);
      setPhotoIndex(0);
      setTestStartTime(
        roomData.status === "running" && !alreadyDone
          ? Date.now()
          : null
      );
      setTestTime(0);
      setMode("player");

    } catch (err) {
      console.error("Chyba pri pripájaní hráča:", err);
      setMessage(
        "Nepodarilo sa pripojiť k testu. " +
        (err?.message || "")
      );
    } finally {
      setLoading(false);
    }
  }

  // =========================================
  // REALTIME + KONTROLA MIESTNOSTI
  // =========================================

  useEffect(() => {
    if (!room?.id) {
      return;
    }

    const roomId = room.id;

    const checkRoom = async () => {
      const {
        data,
        error
      } = await supabase
        .from("shared_test_rooms")
        .select("*")
        .eq("id", roomId)
        .maybeSingle();

      if (error) {
        console.error("PLAYER ROOM CHECK CHYBA:", error);
        return;
      }

      if (data) {
        setRoom((prev) => {
          // Zachováme question_data, ak by náhodou v čiastočnej odpovedi chýbalo
          if (!data.question_data && prev?.question_data) {
            return { ...data, question_data: prev.question_data };
          }
          return data;
        });
      }
    };

    checkRoom();

    const interval = setInterval(checkRoom, 1000);

    const channel = supabase
      .channel(`shared-test-player-room-${roomId}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "shared_test_rooms",
          filter: `id=eq.${roomId}`
        },
        (payload) => {
          if (payload.new) {
            setRoom((prev) => {
              if (!payload.new.question_data && prev?.question_data) {
                return { ...payload.new, question_data: prev.question_data };
              }
              return payload.new;
            });
          }
        }
      )
      .subscribe();

    return () => {
      clearInterval(interval);
      supabase.removeChannel(channel);
    };
  }, [room?.id]);

  // =========================================
  // REALTIME – HRÁČ
  // =========================================

  useEffect(() => {
    if (!player?.id) {
      return;
    }

    const channel = supabase
      .channel(`shared-test-player-${player.id}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "shared_test_players",
          filter: `id=eq.${player.id}`
        },
        (payload) => {
          if (payload.new) {
            setPlayer(payload.new);
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [player?.id]);

  // =========================================
  // PRÍPRAVA OTÁZKY
  // =========================================

  useEffect(() => {
    if (
      !room ||
      room.status !== "running" ||
      localFinished ||
      Number(room.test_type) !== 1
    ) {
      return;
    }

    const currentPlant = getCurrentPlant();

    if (!currentPlant) {
      return;
    }

    const questionKey = `${room.id}-${localQuestion}-${currentPlant.id}`;

    // Ak už máme túto otázku pripravenú a options nie sú prázdne, neprepíšeme ich
    if (
      preparedQuestionRef.current === questionKey &&
      options.length > 0
    ) {
      return;
    }

    preparedQuestionRef.current = questionKey;
    setAnswerResult(null);
    setPhotoIndex(0);
    createOptions(currentPlant);

    if (!testStartTime) {
      setTestStartTime(Date.now());
    }
  }, [
    room?.id,
    room?.status,
    room?.question_data,
    room?.category,
    localQuestion,
    localFinished
  ]);

  // =========================================
  // UKONČENIE ČASOVAČA PRI SKONČENÍ TESTU
  // =========================================

  useEffect(() => {
    const isDone =
      room?.status === "finished" ||
      localFinished;

    if (!isDone) {
      return;
    }

    if (nextQuestionTimerRef.current) {
      clearTimeout(nextQuestionTimerRef.current);
      nextQuestionTimerRef.current = null;
    }

    if (testStartTime) {
      setTestTime(
        Math.max(
          0,
          Math.floor((Date.now() - testStartTime) / 1000)
        )
      );
    }
  }, [
    room?.status,
    localFinished,
    testStartTime
  ]);

  useEffect(() => {
    return () => {
      if (nextQuestionTimerRef.current) {
        clearTimeout(nextQuestionTimerRef.current);
      }
    };
  }, []);

  // =========================================
  // AUTOMATICKÉ MENENIE FOTOGRAFIÍ
  // KAŽDÉ 2 SEKUNDY
  // =========================================

  useEffect(() => {
    if (
      !room ||
      room.status !== "running" ||
      Number(room.test_type) !== 1 ||
      options.length === 0 ||
      answerResult
    ) {
      return;
    }

    const interval = setInterval(() => {
      setPhotoIndex((prev) => prev + 1);
    }, 2000);

    return () => clearInterval(interval);
  }, [
    room?.status,
    localQuestion,
    options,
    answerResult
  ]);

  // =========================================
  // ODPOVEĎ
  // =========================================

  async function checkAnswer(selectedPlant) {
    if (
      answerResult ||
      !player ||
      !room ||
      room.status !== "running" ||
      localFinished
    ) {
      return;
    }

    const correctPlant = getCurrentPlant();

    if (!correctPlant) {
      return;
    }

    const correct =
      String(selectedPlant.id) === String(correctPlant.id);

    const totalQuestions = Number(room.total_questions || 0);
    const currentQ = Number(localQuestion || 1);
    const isLast = currentQ >= totalQuestions;
    const newScore =
      Number(player.score || 0) + (correct ? 1 : 0);

    setAnswerResult({
      correct,
      selected: selectedPlant,
      correctPlant
    });

    if (nextQuestionTimerRef.current) {
      clearTimeout(nextQuestionTimerRef.current);
    }

    nextQuestionTimerRef.current = setTimeout(() => {
      nextQuestionTimerRef.current = null;

      if (isLast) {
        setLocalFinished(true);
      } else {
        preparedQuestionRef.current = null;
        setLocalQuestion((prev) => prev + 1);
        setAnswerResult(null);
        setPhotoIndex(0);
      }
    }, 3000);

    try {
      const {
        data,
        error
      } = await supabase
        .from("shared_test_players")
        .update({
          score: newScore,
          current_answer: String(currentQ),
          answered: true,
          finished: isLast
        })
        .eq("id", player.id)
        .select()
        .single();

      if (error) {
        throw error;
      }

      setPlayer(data);
    } catch (err) {
      console.error("Chyba pri ukladaní odpovede:", err);
    }
  }

  // =========================================
  // ODCHOD
  // =========================================

  async function leaveRoom() {
    if (nextQuestionTimerRef.current) {
      clearTimeout(nextQuestionTimerRef.current);
      nextQuestionTimerRef.current = null;
    }

    preparedQuestionRef.current = null;
    setRoom(null);
    setPlayer(null);
    setMode(null);
    setMessage("");
    setOptions([]);
    setAnswerResult(null);
    setPhotoIndex(0);
    setTestStartTime(null);
    setTestTime(0);
    setLocalQuestion(1);
    setLocalFinished(false);
  }

  // Systémové tlačidlo späť na mobile
  useBackButton(
    Boolean(mode),
    mode === "player" ? leaveRoom : () => setMode(null)
  );

  // =========================================
  // ÚVOD
  // =========================================

  if (!mode) {
    return (
      <div className="app">
        <h1>👥 Spoločný test</h1>

        <p>
          Vyber, či vytváraš test alebo
          sa pripájaš k existujúcemu testu.
        </p>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: "15px",
            marginTop: "30px"
          }}
        >
          <button
            onClick={() => setMode("organizer")}
            style={{
              width: "300px",
              fontSize: "18px",
              padding: "15px"
            }}
          >
            👑 Organizátor
          </button>

          <button
            onClick={() => setMode("playerForm")}
            style={{
              width: "300px",
              fontSize: "18px",
              padding: "15px"
            }}
          >
            👤 Pripojiť sa k testu
          </button>
        </div>

        <br />

        {goBack && (
          <button onClick={goBack}>
            ⬅ Späť
          </button>
        )}
      </div>
    );
  }

  // =========================================
  // ORGANIZÁTOR
  // =========================================

  if (mode === "organizer") {
    return (
      <GroupOrganizer
        category={category}
        goBack={() => setMode(null)}
      />
    );
  }

  // =========================================
  // HRÁČ – FORMULÁR
  // =========================================

  if (mode === "playerForm") {
    return (
      <div className="app">
        <h1>👤 Pripojiť sa k testu</h1>

        <p>Tvoje meno (max. 8 písmen)</p>

        <input
          type="text"
          maxLength={8}
          placeholder="Zadaj meno"
          value={name}
          onChange={(e) =>
            setName(e.target.value.slice(0, 8))
          }
          style={{
            fontSize: "18px",
            padding: "10px",
            width: "280px",
            maxWidth: "90%"
          }}
        />

        <p>Kód testu</p>

        <input
          type="text"
          placeholder="Napr. A7K4"
          value={roomCode}
          onChange={(e) =>
            setRoomCode(e.target.value.toUpperCase())
          }
          style={{
            fontSize: "18px",
            padding: "10px",
            width: "280px",
            maxWidth: "90%",
            textAlign: "center"
          }}
        />

        <div style={{ marginTop: "20px" }}>
          <button
            onClick={joinRoom}
            disabled={loading}
          >
            {loading ? "⏳ Pripájam..." : "Pripojiť sa"}
          </button>
        </div>

        {message && (
          <p
            style={{
              color: "red",
              fontWeight: "bold"
            }}
          >
            {message}
          </p>
        )}

        <br />

        <button onClick={() => setMode(null)}>
          ⬅ Späť
        </button>
      </div>
    );
  }

  // =========================================
  // HRÁČ
  // =========================================

  if (mode === "player") {
    const roomCategoryKeys = parseCategories(room?.category);

    const categoriesLabel = roomCategoryKeys
      .map((key) => {
        const info = categories[key];
        return info ? `${info.icon} ${info.name}` : key;
      })
      .join(", ");

    const currentQuestion = Number(localQuestion || 1);
    const totalQuestions = Number(room?.total_questions || 0);

    const testFinished =
      room?.status === "finished" ||
      localFinished;

    const testRunning =
      room?.status === "running" &&
      !testFinished;

    const currentPlant = getCurrentPlant();

    // =======================================
    // ČAKÁREŇ
    // =======================================

    if (!testRunning && !testFinished) {
      return (
        <div className="app">
          <h1>👤 Hráč</h1>

          <h2 style={{ fontSize: "1.15rem", lineHeight: 1.4 }}>
            {categoriesLabel}
          </h2>

          <p>
            Meno: <strong>{player?.name}</strong>
          </p>

          <p>
            Kód testu: <strong>{room?.room_code}</strong>
          </p>

          <hr />

          <h2>⏳ Čakáme na organizátora...</h2>

          <p>Organizátor zatiaľ test nespustil.</p>

          <button onClick={leaveRoom}>
            ⬅ Opustiť test
          </button>
        </div>
      );
    }

    // =======================================
    // TEST 1 – AKTÍVNA OTÁZKA
    // =======================================

    if (testRunning && Number(room?.test_type) === 1) {
      if (!currentPlant || options.length === 0) {
        return (
          <div className="app">
            <h2>⏳ Načítavam otázku a obrázky...</h2>
          </div>
        );
      }

      return (
        <div className="app">
          <button
            className="back-button"
            onClick={leaveRoom}
          >
            ⬅ Opustiť test
          </button>

          <h1>🌿 Poznaj rastlinu</h1>

          <div className="progress">
            <p>
              Otázka {currentQuestion} / {totalQuestions}
              &nbsp;&nbsp;&nbsp;
              ✅ Správne: {player?.score ?? 0}
            </p>
          </div>

          <h2 key={`player-question-${currentQuestion}`}>
            Ktorá rastlina je{" "}
            <i translate="no">{currentPlant.latin}</i>?
          </h2>

          <p>Vyber správny obrázok.</p>

          {/* =================================
              FOTOGRAFIE
              ================================= */}

          <div className="images">
            {options.map((option) => {
              const photos = Array.isArray(option.images)
                ? option.images
                : [];

              if (photos.length === 0) {
                return null;
              }

              const currentPhoto =
                photos[photoIndex % photos.length];

              const isSelected =
                answerResult &&
                String(answerResult.selected.id) === String(option.id);

              const isCorrectPlant =
                String(option.id) === String(currentPlant.id);

              return (
                <div
                  className="quiz-image-wrapper"
                  key={`${currentQuestion}-${option.id}`}
                >
                  <img
                    key={`${currentQuestion}-${option.id}-${currentPhoto}`}
                    src={`/plants/${currentPhoto}`}
                    alt={option.name}
                    loading="eager"
                    onError={(e) => {
                      if (photos.length > 1 && e.currentTarget.dataset.fallback !== "1") {
                        e.currentTarget.dataset.fallback = "1";
                        e.currentTarget.src = `/plants/${photos[0]}`;
                      }
                    }}
                    className={
                      answerResult
                        ? isSelected
                          ? answerResult.correct
                            ? "correct-image"
                            : "wrong-image"
                          : isCorrectPlant
                            ? "correct-image"
                            : "disabled-image"
                        : ""
                    }
                    onClick={() =>
                      !answerResult && checkAnswer(option)
                    }
                  />
                </div>
              );
            })}

            {/* =================================
                VÝSLEDOK ODPOVEDE
                ================================= */}

            {answerResult && (
              <div
                className={`answer-overlay ${
                  answerResult.correct ? "correct" : "incorrect"
                }`}
              >
                <div className="answer-title">
                  {answerResult.correct ? "SPRÁVNE!" : "NESPRÁVNE!"}
                </div>

                <div className="answer-info">
                  <div>Klikol si na:</div>

                  <div className="answer-latin">
                    <i translate="no">{answerResult.selected.latin}</i>
                  </div>

                  {!answerResult.correct && (
                    <div style={{ marginTop: "10px" }}>
                      Správne je:
                      <div className="answer-latin">
                        <i translate="no">
                          {answerResult.correctPlant.latin}
                        </i>
                      </div>
                    </div>
                  )}
                </div>

                <div style={{ marginTop: "15px" }}>
                  {localQuestion >= totalQuestions
                    ? "⏳ Vyhodnocujem test o 3 sekundy..."
                    : "⏳ Ďalšia otázka o 3 sekundy..."}
                </div>
              </div>
            )}
          </div>

          <p style={{ marginTop: "20px" }}>
            {answerResult
              ? "Odpoveď bola odoslaná."
              : "Vyber jeden zo štyroch obrázkov."}
          </p>
        </div>
      );
    }

    // =======================================
    // TEST UKONČENÝ
    // =======================================

    if (testFinished) {
      const percentage =
        totalQuestions > 0
          ? Math.round(
              ((player?.score ?? 0) / totalQuestions) * 100
            )
          : 0;

      let resultGif;

      if (percentage === 100) {
        resultGif = "/gifs/test100.gif";
      } else if (percentage >= 61) {
        resultGif = "/gifs/testdo99.gif";
      } else if (percentage >= 26) {
        resultGif = "/gifs/testdo60.gif";
      } else {
        resultGif = "/gifs/testdo25.gif";
      }

      const minutes = Math.floor(testTime / 60);
      const seconds = testTime % 60;

      const formattedTime =
        `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;

      return (
        <div className="app">
          <h1>🏆 Vyhodnotenie</h1>

          <img
            src={resultGif}
            alt="Výsledok testu"
            style={{
              maxWidth: "270px",
              width: "90%",
              margin: "20px auto",
              display: "block"
            }}
          />

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(3, 1fr)",
              maxWidth: "500px",
              width: "90%",
              margin: "20px auto",
              border: "1px solid #ccc",
              borderRadius: "10px",
              overflow: "hidden",
              background: "white"
            }}
          >
            <div
              style={{
                padding: "10px 5px",
                textAlign: "center",
                borderRight: "1px solid #ccc"
              }}
            >
              <div>Otázky</div>
              <strong>
                {player?.score ?? 0} / {totalQuestions}
              </strong>
            </div>

            <div
              style={{
                padding: "10px 5px",
                textAlign: "center",
                borderRight: "1px solid #ccc"
              }}
            >
              <div>Úspešnosť</div>
              <strong>{percentage} %</strong>
            </div>

            <div
              style={{
                padding: "10px 5px",
                textAlign: "center"
              }}
            >
              <div>Čas</div>
              <strong>{formattedTime}</strong>
            </div>
          </div>

          <button onClick={leaveRoom}>
            ⬅ Späť
          </button>
        </div>
      );
    }
  }

  return null;
}

export default SharedTest;