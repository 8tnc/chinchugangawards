import { Canvas } from '@react-three/fiber';
import { Environment, Lightformer, OrbitControls } from '@react-three/drei';
import { CrownModel } from './CrownModel';

export function CrownModelCanvas({ className }) {
    return (
        <div className={className}>
            <Canvas
                dpr={[1, 2]}
                camera={{
                    position: [15, 1, 0],
                    fov: 45,
                    near: 0.1,
                    far: 50
                }}>
                <ambientLight intensity={0.6} />
                <directionalLight position={[5, 8, 5]} intensity={3} color="#fff4d6" />
                <pointLight position={[-6, 2, -4]} intensity={60} color="#a855f7" />
                {/* Entorno generado localmente para los reflejos del oro (sin descargas) */}
                <Environment resolution={256} frames={1}>
                    <Lightformer form="rect" intensity={4} color="#fff3d1" position={[0, 6, 0]} rotation-x={Math.PI / 2} scale={[12, 12, 1]} />
                    <Lightformer form="rect" intensity={3} color="#c084fc" position={[-8, 1, 0]} rotation-y={Math.PI / 2} scale={[6, 10, 1]} />
                    <Lightformer form="rect" intensity={2.5} color="#ffffff" position={[8, 2, 4]} rotation-y={-Math.PI / 2} scale={[4, 8, 1]} />
                    <Lightformer form="ring" intensity={2} color="#f5c542" position={[0, 0, -8]} scale={4} />
                    <Lightformer form="rect" intensity={2.2} color="#ffe9b0" position={[10, -1, 0]} rotation-y={-Math.PI / 2} scale={[14, 3, 1]} />
                </Environment>
                <CrownModel />
                <OrbitControls enableZoom={false} enablePan={false} minPolarAngle={Math.PI / 2} maxPolarAngle={Math.PI / 2} />
            </Canvas>
        </div>
    );
}
