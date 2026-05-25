import { useEffect, useRef } from "react";
import * as THREE from "three";
import type { VRM } from "@pixiv/three-vrm";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader";
import { mixamoVRMRigMap } from "../utils/mixamoVRMRigMap";

const ALLOWED_MOODS = new Set(["neutral", "happy", "angry", "shy", "love"]);

const normalizeMood = (value: string) => (ALLOWED_MOODS.has(value) ? value : "neutral");

export function useVRMAnimation(
  vrm: VRM | null,
  isTalking: boolean,
  mood: string,
  audioData?: string | null
): void {
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const fbxMixerRef = useRef<THREE.AnimationMixer | null>(null);
  const fbxSceneRef = useRef<THREE.Group | null>(null);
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

    const loader = new FBXLoader();
    loader.load("/animations/idle.fbx", (fbx) => {
      const clip = fbx.animations[0];
      const tracks: THREE.KeyframeTrack[] = [];

      clip.tracks.forEach((track) => {
        const trackSplitted = track.name.split(".");
        const mixamoBoneName = trackSplitted[0];
        const vrmBoneName = mixamoVRMRigMap[mixamoBoneName];

        if (vrmBoneName) {
          const node = vrm.humanoid?.getNormalizedBoneNode(vrmBoneName as any);
          if (node) {
            track.name = node.name + "." + trackSplitted[1];

            if (vrmBoneName === "hips" && track.name.endsWith(".position")) {
              // Ignore hips position to prevent sinking
            } else {
              tracks.push(track);
            }
          }
        }
      });

      const retargetedClip = new THREE.AnimationClip(clip.name, clip.duration, tracks);
      mixerRef.current?.clipAction(retargetedClip).play();
    });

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

      fbxMixerRef.current?.update(delta);
      if (fbxSceneRef.current && vrm) {
        Object.keys(mixamoVRMRigMap).forEach((mixamoBoneName) => {
          const vrmBoneName = mixamoVRMRigMap[mixamoBoneName];
          const fbxNode = fbxSceneRef.current!.getObjectByName(mixamoBoneName);
          const vrmNode = vrm.humanoid?.getNormalizedBoneNode(vrmBoneName as any);
          
          if (fbxNode && vrmNode) {
            vrmNode.quaternion.copy(fbxNode.quaternion);
          }
        });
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
