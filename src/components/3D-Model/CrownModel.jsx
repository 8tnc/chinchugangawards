import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

// Corona dorada de la Chinchu Gang, construida con geometrías de three.js
const SPIKES = 8;
const R_BOTTOM = 1.35;
const R_TOP = 1.5;
const BAND_H = 0.9;

const gold = new THREE.MeshStandardMaterial({ color: '#f2c14e', metalness: 1, roughness: 0.22 });
const gem = new THREE.MeshStandardMaterial({
    color: '#8b3dff',
    emissive: '#4c1d95',
    emissiveIntensity: 0.9,
    metalness: 0.2,
    roughness: 0.08,
});
const velvet = new THREE.MeshStandardMaterial({ color: '#3b0f6b', roughness: 0.95, side: THREE.DoubleSide });

export function CrownModel() {
    const spin = useRef();
    const bob = useRef();

    const bandGeometry = useMemo(() => {
        const profile = [
            new THREE.Vector2(R_BOTTOM - 0.1, -BAND_H / 2),
            new THREE.Vector2(R_BOTTOM + 0.02, -BAND_H / 2),
            new THREE.Vector2(R_TOP + 0.02, BAND_H / 2),
            new THREE.Vector2(R_TOP - 0.1, BAND_H / 2),
            new THREE.Vector2(R_BOTTOM - 0.1, -BAND_H / 2),
        ];
        return new THREE.LatheGeometry(profile, 96);
    }, []);

    const spikes = useMemo(
        () =>
            Array.from({ length: SPIKES }, (_, i) => {
                const angle = (i / SPIKES) * Math.PI * 2;
                const tall = i % 2 === 0;
                return { angle, tall, height: tall ? 1.25 : 0.75 };
            }),
        []
    );

    useFrame((state, delta) => {
        if (spin.current) spin.current.rotation.y += delta * 0.35;
        if (bob.current) bob.current.position.y = Math.sin(state.clock.elapsedTime * 1.2) * 0.15;
    });

    return (
        <group ref={bob}>
            <group rotation={[0, 0, -0.28]} scale={2.6} position={[0, -1.4, 0]}>
                <group ref={spin}>
                    {/* Aro principal y bordes */}
                    <mesh geometry={bandGeometry} material={gold} />
                    <mesh material={gold} position={[0, -BAND_H / 2, 0]} rotation={[Math.PI / 2, 0, 0]}>
                        <torusGeometry args={[R_BOTTOM, 0.065, 12, 96]} />
                    </mesh>
                    <mesh material={gold} position={[0, BAND_H / 2, 0]} rotation={[Math.PI / 2, 0, 0]}>
                        <torusGeometry args={[R_TOP, 0.065, 12, 96]} />
                    </mesh>

                    {/* Terciopelo interior con remate */}
                    <mesh material={velvet} position={[0, -0.15, 0]} scale={[1, 0.62, 1]}>
                        <sphereGeometry args={[R_BOTTOM - 0.08, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2]} />
                    </mesh>
                    <mesh material={gold} position={[0, 0.72, 0]}>
                        <sphereGeometry args={[0.16, 24, 24]} />
                    </mesh>

                    {/* Puntas, perlas y gemas */}
                    {spikes.map(({ angle, tall, height }) => (
                        <group
                            key={angle}
                            position={[Math.cos(angle) * (R_TOP - 0.05), 0, Math.sin(angle) * (R_TOP - 0.05)]}
                            rotation={[0, -angle, 0]}
                        >
                            <group position={[0, BAND_H / 2, 0]} rotation={[0, 0, -0.12]}>
                                <mesh material={gold} position={[0, height / 2, 0]} scale={[0.5, 1, 1]} rotation={[0, Math.PI / 4, 0]}>
                                    <coneGeometry args={[tall ? 0.46 : 0.36, height, 4]} />
                                </mesh>
                                <mesh material={tall ? gold : gem} position={[0, height + 0.05, 0]}>
                                    <sphereGeometry args={[tall ? 0.13 : 0.09, 20, 20]} />
                                </mesh>
                            </group>
                            <mesh material={gem} position={[0.04, 0, 0]} scale={[0.5, 1.25, 1]}>
                                <octahedronGeometry args={[tall ? 0.19 : 0.12]} />
                            </mesh>
                        </group>
                    ))}
                </group>
            </group>
        </group>
    );
}
