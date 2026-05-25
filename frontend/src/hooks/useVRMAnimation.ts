import { useEffect, useRef } from "react";
import * as THREE from "three";
import type { VRM } from "@pixiv/three-vrm";

const ALLOWED_MOODS = new Set(["neutral", "happy", "angry", "shy", "love"]);

const normalizeMood = (value: string) => (ALLOWED_MOODS.has(value) ? value : "neutral");

export function useVRMAnimation(
  vrm: VRM | null,
  isTalking: boolean,
  mood: string,
  audioData?: string | null
): void {
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const isTalkingRef = useRef(isTalking);
  const moodRef = useRef(mood);
  const lastMoodRef = useRef<string | null>(null);
  const applyMoodRef = useRef<((value: string) => void) | null>(null);
  const resetTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const wasTalkingRef = useRef(false);

  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const isAudioTalkingRef = useRef(false);

  useEffect(() => {
    isTalkingRef.current = isTalking;
  }, [isTalking]);

  useEffect(() => {
    moodRef.current = normalizeMood(mood);
  }, [mood]);

  useEffect(() => {
    if (isTalking) {
      if (resetTimeoutRef.current) {
        clearTimeout(resetTimeoutRef.current);
        resetTimeoutRef.current = null;
      }
      wasTalkingRef.current = true;
      return;
    }

    if (!wasTalkingRef.current) {
      return;
    }

    resetTimeoutRef.current = setTimeout(() => {
      moodRef.current = "neutral";
      applyMoodRef.current?.("neutral");
      resetTimeoutRef.current = null;
    }, 3500);
    wasTalkingRef.current = false;

    return () => {
      if (resetTimeoutRef.current) {
        clearTimeout(resetTimeoutRef.current);
        resetTimeoutRef.current = null;
      }
    };
  }, [isTalking]);

  useEffect(() => {
    if (!audioData) return;

    if (!audioContextRef.current) {
      audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
    }

    const audio = new Audio("data:audio/mp3;base64," + audioData);
    audioElRef.current = audio;

    const analyser = audioContextRef.current.createAnalyser();
    analyser.smoothingTimeConstant = 0.8;
    analyser.fftSize = 512;
    analyserRef.current = analyser;

    const source = audioContextRef.current.createMediaElementSource(audio);
    source.connect(analyser);
    analyser.connect(audioContextRef.current.destination);

    audio.onplay = () => { isAudioTalkingRef.current = true; };
    audio.onended = () => { isAudioTalkingRef.current = false; };

    void audio.play();

    return () => {
      audio.pause();
      source.disconnect();
      analyser.disconnect();
    };
  }, [audioData]);

  useEffect(() => {
    if (!vrm?.humanoid) {
      return;
    }

    mixerRef.current = new THREE.AnimationMixer(vrm.scene);

    const applySittingPose = (vrm: VRM) => {
      const getBone = (name: string) => vrm.humanoid?.getNormalizedBoneNode(name as any);
      
      // 1. Abaixar o quadril (sentar na cadeira invisível)
      const hips = getBone('hips');
      if (hips) hips.position.y = -0.55;

      // 2. Pernas (dobradas em 90 graus)
      const leftUpLeg = getBone('leftUpperLeg');
      const leftLeg = getBone('leftLowerLeg');
      const rightUpLeg = getBone('rightUpperLeg');
      const rightLeg = getBone('rightLowerLeg');
      
      if (leftUpLeg) leftUpLeg.rotation.x = 1.4; // Levanta a coxa
      if (leftLeg) leftLeg.rotation.x = -1.4;    // Dobra o joelho
      
      if (rightUpLeg) rightUpLeg.rotation.x = 1.4;
      if (rightLeg) rightLeg.rotation.x = -1.4;

      // 3. Cruzar levemente as pernas (como na imagem de referência)
      if (rightUpLeg) rightUpLeg.rotation.z = -0.15;
      if (leftUpLeg) leftUpLeg.rotation.z = 0.15;

      // 4. Braços relaxados (mão esquerda apoiada na perna, direita pendendo)
      const leftArm = getBone('leftUpperArm');
      const leftForeArm = getBone('leftLowerArm');
      const rightArm = getBone('rightUpperArm');
      const rightForeArm = getBone('rightLowerArm');

      if (leftArm) { leftArm.rotation.z = 0.6; leftArm.rotation.x = 0.3; }
      if (leftForeArm) leftForeArm.rotation.x = -0.5;

      if (rightArm) { rightArm.rotation.z = -0.4; rightArm.rotation.x = 0.2; }
      if (rightForeArm) rightForeArm.rotation.x = -0.3;
    };

    applySittingPose(vrm);

    const clock = new THREE.Clock();
    let frameId: number | null = null;
    let blinkUntil = 0;
    let nextBlinkTime = 2.5 + Math.random();
    let currentMouthOpen = 0;

    const applyBlink = (value: number, baseBlink: number) => {
      const manager = vrm.expressionManager ?? vrm.blendShapeProxy;
      if (!manager || !("setValue" in manager)) {
        return;
      }

      const blinkValue = Math.min(1, value + baseBlink);
      manager.setValue("blink", blinkValue);
      manager.setValue("blink_l", blinkValue);
      manager.setValue("blink_r", blinkValue);
      manager.setValue("Blink", blinkValue);
    };

    const applyMood = (value: string) => {
      const manager = vrm.expressionManager ?? vrm.blendShapeProxy;
      if (!manager || !("setValue" in manager)) {
        return;
      }

      const normalizedMood = normalizeMood(value);
      if (lastMoodRef.current !== normalizedMood) {
        console.log("Mood aplicado:", normalizedMood);
        lastMoodRef.current = normalizedMood;
      }

      const setExpression = (name: string, amount: number) => {
        manager.setValue(name, amount);
      };

      const expressionSources = manager as unknown as {
        expressionMap?: Record<string, unknown>;
        expressions?: Record<string, unknown>;
      };
      const expressionKeys = Object.keys(
        expressionSources.expressionMap ?? expressionSources.expressions ?? {}
      );

      expressionKeys.forEach((key) => {
        setExpression(key, 0.0);
      });

      if (normalizedMood === "happy") {
        setExpression("joy", 0.75);
        setExpression("Joy", 0.75);
        setExpression("happy", 0.85);
        setExpression("Happy", 0.85);
      }

      if (normalizedMood === "angry") {
        setExpression("angry", 1.0);
        setExpression("Angry", 1.0);
        setExpression("blink", 0.3);
        setExpression("Blink", 0.3);
      }

      if (normalizedMood === "shy") {
        setExpression("joy", 0.65);
        setExpression("Joy", 0.65);
        setExpression("happy", 0.75);
        setExpression("Happy", 0.75);
        setExpression("blink", 0.45);
        setExpression("Blink", 0.45);
      }

      if (normalizedMood === "love") {
        setExpression("joy", 0.7);
        setExpression("Joy", 0.7);
        setExpression("happy", 0.9);
        setExpression("Happy", 0.9);
      }
    };

    applyMoodRef.current = applyMood;

    const animate = () => {
      const delta = clock.getDelta();
      const elapsed = clock.getElapsedTime();
      const currentMood = moodRef.current;

      applyMood(currentMood);

      if (elapsed >= nextBlinkTime) {
        blinkUntil = elapsed + 0.12;
        nextBlinkTime = elapsed + 3 + Math.random();
      }

      const blinkValue = elapsed <= blinkUntil ? 1 : 0;
      const baseBlink =
        currentMood === "shy" ? 0.35 : currentMood === "angry" ? 0.2 : 0;
      applyBlink(blinkValue, baseBlink);

      // Real-time audio lip-sync with Lerp physics
      if (isAudioTalkingRef.current && analyserRef.current) {
        const analyser = analyserRef.current;
        const dataArray = new Uint8Array(analyser.frequencyBinCount);
        analyser.getByteFrequencyData(dataArray);

        let sum = 0;
        for (let i = 0; i < dataArray.length; i++) {
          sum += dataArray[i];
        }
        const averageVolume = sum / dataArray.length;
        
        let targetOpen = 0;
        if (averageVolume > 3.0) {
          targetOpen = Math.min(0.7, averageVolume / 35.0);
        }
        
        currentMouthOpen += (targetOpen - currentMouthOpen) * 0.15;
      } else {
        currentMouthOpen += (0.0 - currentMouthOpen) * 0.15;
      }

      const manager = vrm.expressionManager ?? vrm.blendShapeProxy;
      if (manager && "setValue" in manager) {
        const capMouth = ["happy", "love", "shy"].includes(currentMood) ? 0.5 : 1;
        manager.setValue("aa", currentMouthOpen * capMouth);
      }

      const time = Date.now() * 0.001;
      const chest = vrm.humanoid?.getNormalizedBoneNode('chest' as any);
      if (chest) chest.rotation.x = Math.sin(time) * 0.02;

      mixerRef.current?.update(delta);
      vrm.update(delta);

      frameId = requestAnimationFrame(animate);
    };

    frameId = requestAnimationFrame(animate);

    return () => {
      if (frameId) {
        cancelAnimationFrame(frameId);
      }
    };
  }, [vrm]);
}
