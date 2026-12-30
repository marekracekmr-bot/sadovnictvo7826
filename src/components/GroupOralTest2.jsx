import { useEffect, useState } from "react";
import plants from "../data/plants";
import { isInAnyCategory } from "../data/plantCategories";

function GroupOralTest2({
  selectedCategories,
  questionsPerStudent,
  studentNames,
  goBack
}) {
  const perStudentCount = Math.max(1, Number(questionsPerStudent) || 1);

  // Rastliny z vybraných kategórií, ktoré majú aspoň jeden obrázok
  const availablePlants = plants.filter(
    (plant) =>
      isInAnyCategory(plant, selectedCategories) &&
      Array.isArray(plant.images) &&
      plant.images.length > 0
  );

  // Pomocná funkcia na zamiešanie poľa
  function shuffleArray(items) {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  // Vytvorenie spravodlivého náhodného poradia žiakov po kolách:
  // Každý žiak ide v každom kole práve raz v náhodnom poradí,
  // takže každý žiak dostane presne `perStudentCount` otázok.
  function buildTurnQueue(studentsList, perStudent) {
    const queue = [];
    for (let round = 0; round < perStudent; round++) {
      const roundOrder = shuffleArray(studentsList.map((s) => s.id));
      if (
        queue.length > 0 &&
        roundOrder.length > 1 &&
        roundOrder[0] === queue[queue.length - 1]
      ) {
        const swapIndex = Math.floor(Math.random() * (roundOrder.length - 1)) + 1;
        [roundOrder[0], roundOrder[swapIndex]] = [
          roundOrder[swapIndex],
          roundOrder[0]
        ];
      }
      queue.push(...roundOrder);
    }
    return queue;
  }

  // Vytvorenie náhodného poradia rastlín pre všetky otázky
  function buildPlantQueue(totalTurns) {
    if (availablePlants.length === 0) {
      return [];
    }

    const queue = [];
    while (queue.length < totalTurns) {
      const batch = shuffleArray(availablePlants);
      if (
        queue.length > 0 &&
        batch.length > 1 &&
        batch[0].id === queue[queue.length - 1].id
      ) {
        [batch[0], batch[1]] = [batch[1], batch[0]];
      }
      queue.push(...batch);
    }
    return queue.slice(0, totalTurns);
  }

  const [students, setStudents] = useState([]);
  const [turnQueue, setTurnQueue] = useState([]);
  const [plantQueue, setPlantQueue] = useState([]);
  const [turnIndex, setTurnIndex] = useState(0);
  const [photoIndex, setPhotoIndex] = useState(0);
  const [autoPhoto, setAutoPhoto] = useState(true);
  const [showPlantAnswer, setShowPlantAnswer] = useState(false);
  const [finished, setFinished] = useState(false);

  // Jednotná inicializácia pri štarte a prednačítanie všetkých obrázkov do pamäte
  useEffect(() => {
    const initialStudents = studentNames.map((name, idx) => ({
      id: `student-${idx}`,
      name: name.trim(),
      correct: 0,
      answered: 0
    }));

    const totalTurns = initialStudents.length * perStudentCount;
    const generatedPlants = buildPlantQueue(totalTurns);

    setStudents(initialStudents);
    setTurnQueue(buildTurnQueue(initialStudents, perStudentCount));
    setPlantQueue(generatedPlants);
    setTurnIndex(0);
    setPhotoIndex(0);
    setAutoPhoto(true);
    setShowPlantAnswer(false);
    setFinished(false);

    // Prednačítanie všetkých fotografií vybraných rastlín, aby pri prepínaní neskákali
    const uniquePhotos = new Set();
    generatedPlants.forEach((plant) => {
      (plant.images || []).forEach((img) => uniquePhotos.add(img));
    });
    uniquePhotos.forEach((imgPath) => {
      const preloadImg = new Image();
      preloadImg.src = `/plants/${imgPath}`;
    });
  }, [studentNames, perStudentCount]);

  const totalTurns = turnQueue.length;
  const currentStudentId = !finished ? turnQueue[turnIndex] : null;
  const currentPlant = !finished ? plantQueue[turnIndex] : null;

  // Automatické prepínanie fotografií aktuálnej rastliny každé 2 sekundy
  useEffect(() => {
    if (!currentPlant || finished || !autoPhoto) {
      return;
    }

    const photos = currentPlant.images || [];
    if (photos.length <= 1) {
      return;
    }

    const interval = setInterval(() => {
      setPhotoIndex((prev) => prev + 1);
    }, 2000);

    return () => clearInterval(interval);
  }, [currentPlant, finished, autoPhoto]);

  function handleNextPhoto() {
    if (!currentPlant) {
      return;
    }
    const photos = currentPlant.images || [];
    if (photos.length <= 1) {
      return;
    }
    setAutoPhoto(false);
    setPhotoIndex((prev) => prev + 1);
  }

  function handleGrade(studentId, isCorrect) {
    if (finished || studentId !== currentStudentId) {
      return;
    }

    setStudents((prev) =>
      prev.map((s) =>
        s.id === studentId
          ? {
              ...s,
              correct: s.correct + (isCorrect ? 1 : 0),
              answered: s.answered + 1
            }
          : s
      )
    );

    const nextIndex = turnIndex + 1;
    if (nextIndex >= totalTurns) {
      setFinished(true);
      setShowPlantAnswer(false);
    } else {
      setTurnIndex(nextIndex);
      setPhotoIndex(0);
      setAutoPhoto(true);
      setShowPlantAnswer(false);
    }
  }

  function restartSameTest() {
    const resetStudents = students.map((s) => ({
      ...s,
      correct: 0,
      answered: 0
    }));
    const total = resetStudents.length * perStudentCount;

    setStudents(resetStudents);
    setTurnQueue(buildTurnQueue(resetStudents, perStudentCount));
    setPlantQueue(buildPlantQueue(total));
    setTurnIndex(0);
    setPhotoIndex(0);
    setAutoPhoto(true);
    setShowPlantAnswer(false);
    setFinished(false);
  }

  function getPercentage(student) {
    if (!student || student.answered === 0) {
      return 0;
    }
    return Math.round((student.correct / student.answered) * 100);
  }

  // Zoradenie žiakov od najlepšieho podľa percent
  const sortedStudents = [...students].sort((a, b) => {
    const pctA = getPercentage(a);
    const pctB = getPercentage(b);
    if (pctB !== pctA) {
      return pctB - pctA;
    }
    if (b.correct !== a.correct) {
      return b.correct - a.correct;
    }
    return a.name.localeCompare(b.name, "sk");
  });

  const activeStudent = students.find((s) => s.id === currentStudentId) || null;

  if (availablePlants.length === 0) {
    return (
      <div className="app">
        <h1>Aká to je rastlina?</h1>
        <p>Vo vybraných kategóriách nie sú žiadne rastliny s obrázkami.</p>
        <button onClick={goBack}>⬅ Späť</button>
      </div>
    );
  }

  // =========================================
  // UKONČENÝ TEST – VYHODNOTENIE
  // =========================================

  if (finished) {
    return (
      <div className="app">
        <h1>🏁 Vyhodnotenie – Test 2</h1>

        <div
          style={{
            maxWidth: "560px",
            margin: "20px auto",
            padding: "18px",
            background: "#fff",
            border: "2px solid #4caf50",
            borderRadius: "12px"
          }}
        >
          <h2 style={{ marginTop: 0 }}>
            Výsledky žiakov ({perStudentCount}{" "}
            {perStudentCount === 1
              ? "otázka na žiaka"
              : perStudentCount >= 2 && perStudentCount <= 4
                ? "otázky na žiaka"
                : "otázok na žiaka"}
            )
          </h2>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "8px"
            }}
          >
            {sortedStudents.map((student, idx) => {
              const pct = getPercentage(student);
              return (
                <div
                  key={student.id}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    padding: "10px 14px",
                    borderRadius: "8px",
                    background: idx === 0 ? "#fff8e1" : "#f5f5f5",
                    border: idx === 0 ? "2px solid #fbc02d" : "1px solid #ccc",
                    fontSize: "18px",
                    fontWeight: "bold"
                  }}
                >
                  <span>
                    {idx + 1}. {student.name}
                  </span>
                  <span>
                    {student.correct} / {student.answered} ({pct} %)
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div style={{ display: "flex", justifyContent: "center", gap: "12px" }}>
          <button
            onClick={restartSameTest}
            style={{ fontSize: "16px", padding: "10px 20px" }}
          >
            🔄 Opakovať s rovnakými žiakmi
          </button>
          <button
            onClick={goBack}
            style={{ fontSize: "16px", padding: "10px 20px" }}
          >
            ⬅ Späť na nastavenie
          </button>
        </div>
      </div>
    );
  }

  // =========================================
  // PRIEBEH TESTU NA NOTEBOOKU
  // =========================================

  const photos = currentPlant?.images || [];
  const currentPhoto =
    photos.length > 0 ? photos[photoIndex % photos.length] : null;

  return (
    <div className="app">
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          maxWidth: "1150px",
          margin: "0 auto 10px"
        }}
      >
        <button
          className="back-button"
          onClick={goBack}
          style={{ margin: 0 }}
        >
          ⬅ Späť
        </button>

        <div style={{ fontSize: "15px", fontWeight: "bold", color: "#444" }}>
          Každý žiak dostane: {perStudentCount}{" "}
          {perStudentCount === 1
            ? "otázku"
            : perStudentCount >= 2 && perStudentCount <= 4
              ? "otázky"
              : "otázok"}{" "}
          &nbsp;|&nbsp; Celkovo: {turnIndex + 1} / {totalTurns}
        </div>

        <button
          onClick={() => setFinished(true)}
          style={{
            margin: 0,
            background: "#e53935",
            color: "#fff",
            fontWeight: "bold"
          }}
        >
          🏁 Ukončiť
        </button>
      </div>

      <h1 style={{ fontSize: "32px", margin: "6px 0 14px" }}>
        Aká to je rastlina?
      </h1>

      {/* HLAVNÝ DVOJSTĹPCOVÝ LAYOUT: VĽAVO OBRÁZOK, VPRAVO ZOZNAM ŽIAKOV */}
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "center",
          alignItems: "flex-start",
          gap: "24px",
          maxWidth: "1150px",
          margin: "0 auto"
        }}
      >
        {/* ĽAVÁ ČASŤ – PEVNÝ RÁMČEK PRE OBRÁZOK RASTLINY (BEZ SKÁKANIA) */}
        <div
          style={{
            flex: "1 1 520px",
            maxWidth: "640px",
            background: "#fff",
            padding: "14px",
            borderRadius: "14px",
            border: "2px solid #4caf50",
            boxSizing: "border-box"
          }}
        >
          <div
            onClick={handleNextPhoto}
            title="Kliknutím prepneš ďalšiu fotografiu"
            style={{
              width: "100%",
              height: "440px",
              borderRadius: "10px",
              background: "#f4f6f4",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              overflow: "hidden",
              cursor: photos.length > 1 ? "pointer" : "default"
            }}
          >
            {currentPhoto && (
              <img
                src={`/plants/${currentPhoto}`}
                alt="Rastlina"
                decoding="sync"
                style={{
                  width: "100%",
                  height: "100%",
                  objectFit: "contain",
                  display: "block"
                }}
              />
            )}
          </div>

          <div
            style={{
              marginTop: "10px",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: "10px",
              flexWrap: "wrap"
            }}
          >
            <small style={{ color: "#666" }}>
              Fotografia {(photoIndex % Math.max(1, photos.length)) + 1} /{" "}
              {photos.length}
            </small>

            <button
              type="button"
              onClick={() => setShowPlantAnswer((prev) => !prev)}
              style={{
                margin: 0,
                fontSize: "13px",
                padding: "5px 10px",
                background: "#eeeeee",
                color: "#333"
              }}
            >
              {showPlantAnswer ? "🙈 Skryť názov" : "👁️ Zobraziť názov"}
            </button>
          </div>

          {showPlantAnswer && currentPlant && (
            <div
              style={{
                marginTop: "10px",
                padding: "8px 12px",
                borderRadius: "8px",
                background: "#e8f5e9",
                border: "1px solid #81c784",
                fontSize: "17px"
              }}
            >
              <i>{currentPlant.latin}</i> – <strong>{currentPlant.name}</strong>
            </div>
          )}
        </div>

        {/* PRAVÁ ČASŤ – ZOZNAM ŽIAKOV A KVAČKY */}
        <div
          style={{
            flex: "1 1 360px",
            maxWidth: "460px",
            background: "#fff",
            padding: "14px",
            borderRadius: "14px",
            border: "2px solid #ccc",
            boxSizing: "border-box",
            textAlign: "left"
          }}
        >
          {activeStudent && (
            <div
              style={{
                marginBottom: "12px",
                padding: "10px 12px",
                borderRadius: "10px",
                background: "#fff3e0",
                border: "2px solid #ff9800",
                textAlign: "center"
              }}
            >
              <div
                style={{
                  fontSize: "13px",
                  color: "#e65100",
                  fontWeight: "bold"
                }}
              >
                PRÁVE ODPOVEDÁ (otázka {activeStudent.answered + 1} z{" "}
                {perStudentCount}):
              </div>
              <div
                style={{
                  fontSize: "24px",
                  fontWeight: "900",
                  color: "#bf360c"
                }}
              >
                {activeStudent.name}
              </div>
            </div>
          )}

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "6px"
            }}
          >
            {sortedStudents.map((student) => {
              const isActive = student.id === currentStudentId;
              const pct = getPercentage(student);

              return (
                <div
                  key={student.id}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    padding: "8px 10px",
                    borderRadius: "8px",
                    border: isActive
                      ? "2px solid #ff9800"
                      : "1px solid #d0d0d0",
                    background: isActive ? "#fff8e1" : "#f7f7f7",
                    boxShadow: isActive
                      ? "0 0 8px rgba(255, 152, 0, 0.45)"
                      : "none",
                    transition: "background-color 0.2s, border-color 0.2s"
                  }}
                >
                  {/* MENO ŽIAKA A POČET JEHO OTÁZOK */}
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "6px",
                      overflow: "hidden",
                      paddingRight: "8px"
                    }}
                  >
                    <span
                      style={{
                        fontSize: isActive ? "19px" : "16px",
                        fontWeight: isActive ? "900" : "bold",
                        color: isActive ? "#d84315" : "#222",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap"
                      }}
                    >
                      {isActive ? `👉 ${student.name}` : student.name}
                    </span>
                    <span
                      style={{
                        fontSize: "12px",
                        color: "#666",
                        flexShrink: 0
                      }}
                    >
                      ({student.answered}/{perStudentCount})
                    </span>
                  </div>

                  {/* ZELENÁ KVAČKA, ČERVENÁ KVAČKA A PERCENTO */}
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "8px",
                      flexShrink: 0
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => handleGrade(student.id, true)}
                      disabled={!isActive}
                      title="Správna odpoveď"
                      style={{
                        margin: 0,
                        width: "36px",
                        height: "36px",
                        padding: 0,
                        fontSize: "20px",
                        fontWeight: "bold",
                        borderRadius: "8px",
                        background: isActive ? "#2e7d32" : "#c8e6c9",
                        color: "#fff",
                        opacity: isActive ? 1 : 0.45,
                        cursor: isActive ? "pointer" : "default",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center"
                      }}
                    >
                      ✔
                    </button>

                    <button
                      type="button"
                      onClick={() => handleGrade(student.id, false)}
                      disabled={!isActive}
                      title="Nesprávna odpoveď"
                      style={{
                        margin: 0,
                        width: "36px",
                        height: "36px",
                        padding: 0,
                        fontSize: "20px",
                        fontWeight: "bold",
                        borderRadius: "8px",
                        background: isActive ? "#c62828" : "#ffcdd2",
                        color: "#fff",
                        opacity: isActive ? 1 : 0.45,
                        cursor: isActive ? "pointer" : "default",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center"
                      }}
                    >
                      ✖
                    </button>

                    <span
                      style={{
                        minWidth: "48px",
                        textAlign: "right",
                        fontSize: "16px",
                        fontWeight: "bold",
                        color: "#222"
                      }}
                    >
                      {pct} %
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

export default GroupOralTest2;