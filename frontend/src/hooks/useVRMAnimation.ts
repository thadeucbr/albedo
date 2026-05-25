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

    const baseRotations = new Map<string, THREE.Euler>();
    const captureBase = (name: string) => {
      const node = vrm.humanoid?.getNormalizedBoneNode(name);
      if (node) {
        baseRotations.set(name, node.rotation.clone());
      }
    };

    captureBase("hips");
    captureBase("spine");
    captureBase("neck");
    captureBase("head");

    const applyStaticPose = () => {
      const leftUpperArm = vrm.humanoid.getNormalizedBoneNode("leftUpperArm");
      const rightUpperArm = vrm.humanoid.getNormalizedBoneNode("rightUpperArm");
      const leftLowerArm = vrm.humanoid.getNormalizedBoneNode("leftLowerArm");
      const rightLowerArm = vrm.humanoid.getNormalizedBoneNode("rightLowerArm");
      const leftHand = vrm.humanoid.getNormalizedBoneNode("leftHand");
      const rightHand = vrm.humanoid.getNormalizedBoneNode("rightHand");

      if (leftUpperArm) {
        leftUpperArm.rotation.z = -1.2;
      }
      if (rightUpperArm) {
        rightUpperArm.rotation.z = 1.2;
      }
      if (leftLowerArm) {
        leftLowerArm.rotation.x = 0.2;
      }
      if (rightLowerArm) {
        rightLowerArm.rotation.x = 0.2;
      }
      if (leftHand) {
        leftHand.rotation.z = 0.1;
        leftHand.rotation.y = 0.15;
      }
      if (rightHand) {
        rightHand.rotation.z = -0.1;
        rightHand.rotation.y = -0.15;
      }
    };

    applyStaticPose();

    captureBase("leftUpperArm");
    captureBase("rightUpperArm");
    captureBase("leftLowerArm");
    captureBase("rightLowerArm");
    captureBase("leftHand");
    captureBase("rightHand");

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

    const applyBodyPose = (elapsed: number, talking: boolean, currentMood: string) => {
      const time = elapsed;
      const hipsNode = vrm.humanoid.getNormalizedBoneNode("hips");
      const spineNode = vrm.humanoid.getNormalizedBoneNode("spine");
      const neckNode = vrm.humanoid.getNormalizedBoneNode("neck");
      const headNode = vrm.humanoid.getNormalizedBoneNode("head");
      const leftUpperArm = vrm.humanoid.getNormalizedBoneNode("leftUpperArm");
      const rightUpperArm = vrm.humanoid.getNormalizedBoneNode("rightUpperArm");
      const leftLowerArm = vrm.humanoid.getNormalizedBoneNode("leftLowerArm");
      const rightLowerArm = vrm.humanoid.getNormalizedBoneNode("rightLowerArm");

      const breatheWave = Math.sin(time * 0.5);
      const heartWave = Math.sin(time * 2) * breatheWave;
      const baseSway = breatheWave * 0.01;
      const armFloatZ = heartWave * 0.005;
      const armFloatX = breatheWave * 0.01;
      const headNod = talking ? Math.sin(time * 6.5) * 0.04 : 0;
      const headShake = talking ? Math.sin(time * 9.2 + 1.1) * 0.025 : 0;
      const neckTwist = talking ? Math.sin(time * 7.8 + 0.3) * 0.02 : 0;

      if (leftUpperArm) {
        const base = baseRotations.get("leftUpperArm");
        leftUpperArm.rotation.z = -1.2 + armFloatZ;
        leftUpperArm.rotation.x = (base?.x ?? leftUpperArm.rotation.x) + armFloatX;
      }

      if (rightUpperArm) {
        const base = baseRotations.get("rightUpperArm");
        rightUpperArm.rotation.z = 1.2 + armFloatZ;
        rightUpperArm.rotation.x = (base?.x ?? rightUpperArm.rotation.x) + armFloatX;
      }

      if (leftLowerArm) {
        const base = baseRotations.get("leftLowerArm");
        leftLowerArm.rotation.x = (base?.x ?? leftLowerArm.rotation.x) + 0.2;
      }

      if (rightLowerArm) {
        const base = baseRotations.get("rightLowerArm");
        rightLowerArm.rotation.x = (base?.x ?? rightLowerArm.rotation.x) + 0.2;
      }

      if (hipsNode) {
        const base = baseRotations.get("hips");
        if (base) {
          hipsNode.rotation.y = base.y + baseSway;
          hipsNode.rotation.z = base.z + baseSway;
        }
      }

      if (spineNode) {
        const base = baseRotations.get("spine");
        if (base) {
          spineNode.rotation.y = base.y + baseSway;
          spineNode.rotation.z = base.z + baseSway;
        }
      }

      if (neckNode) {
        const base = baseRotations.get("neck");
        if (base) {
          neckNode.rotation.x = base.x + headNod * 0.4;
          neckNode.rotation.y = base.y + neckTwist + headShake * 0.4;
          neckNode.rotation.z = base.z;
        }
      }

      if (headNode) {
        const base = baseRotations.get("head");
        if (base) {
          headNode.rotation.x = base.x + headNod;
          headNode.rotation.y = base.y + headShake;
          headNode.rotation.z = base.z + (currentMood === "love" ? 0.1 : 0);
        }
      }

    };

    const animate = () => {
      const delta = clock.getDelta();
      const elapsed = clock.getElapsedTime();
      const currentMood = moodRef.current;

      applyBodyPose(elapsed, isTalkingRef.current, currentMood);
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
