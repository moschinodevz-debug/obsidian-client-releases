package com.obsidian.social.cosmetics;

import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.blaze3d.vertex.VertexConsumer;
import net.minecraft.client.renderer.texture.OverlayTexture;

/**
 * High-precision procedural 3D mesh builder for Lunar-quality curved, faceted,
 * and UV-textured cosmetics (spline tubes, smooth tori, ellipsoids, feathered blades,
 * billowing wing membranes, faceted gemstones, 3D stars, and royal crowns).
 */
public final class ObsidianMeshBuilder {
    public static final int FULL_BRIGHT = 0x00F000F0;

    private static final int MAX_KNOTS = 24;
    private static final int MAX_SIDES = 33;

    private static final ThreadLocal<TubeScratch> TUBE_SCRATCH = ThreadLocal.withInitial(TubeScratch::new);
    private static final ThreadLocal<float[]> WEB_PT = ThreadLocal.withInitial(() -> new float[3]);

    private static final class TubeScratch {
        final float[][] ringX = new float[MAX_KNOTS][MAX_SIDES];
        final float[][] ringY = new float[MAX_KNOTS][MAX_SIDES];
        final float[][] ringZ = new float[MAX_KNOTS][MAX_SIDES];
        final float[][] normX = new float[MAX_KNOTS][MAX_SIDES];
        final float[][] normY = new float[MAX_KNOTS][MAX_SIDES];
        final float[][] normZ = new float[MAX_KNOTS][MAX_SIDES];
    }

    private ObsidianMeshBuilder() {}

    public static void quadDoubleSided(
            PoseStack.Pose pose,
            VertexConsumer vc,
            float x1, float y1, float z1, float u1, float v1,
            float x2, float y2, float z2, float u2, float v2,
            float x3, float y3, float z3, float u3, float v3,
            float x4, float y4, float z4, float u4, float v4,
            int r, int g, int b, int a,
            int light
    ) {
        float ux = x2 - x1, uy = y2 - y1, uz = z2 - z1;
        float vx = x4 - x1, vy = y4 - y1, vz = z4 - z1;
        float nx = uy * vz - uz * vy;
        float ny = uz * vx - ux * vz;
        float nz = ux * vy - uy * vx;
        float len = (float) Math.sqrt(nx * nx + ny * ny + nz * nz);
        if (len > 1e-5f) {
            nx /= len;
            ny /= len;
            nz /= len;
        } else {
            nx = 0f;
            ny = 1f;
            nz = 0f;
        }

        // Front face
        emit(pose, vc, x1, y1, z1, u1, v1, r, g, b, a, light, nx, ny, nz);
        emit(pose, vc, x2, y2, z2, u2, v2, r, g, b, a, light, nx, ny, nz);
        emit(pose, vc, x3, y3, z3, u3, v3, r, g, b, a, light, nx, ny, nz);
        emit(pose, vc, x4, y4, z4, u4, v4, r, g, b, a, light, nx, ny, nz);

        // Back face (prevents back-face culling on wings, feathers, membranes & cloaks)
        emit(pose, vc, x4, y4, z4, u4, v4, r, g, b, a, light, -nx, -ny, -nz);
        emit(pose, vc, x3, y3, z3, u3, v3, r, g, b, a, light, -nx, -ny, -nz);
        emit(pose, vc, x2, y2, z2, u2, v2, r, g, b, a, light, -nx, -ny, -nz);
        emit(pose, vc, x1, y1, z1, u1, v1, r, g, b, a, light, -nx, -ny, -nz);
    }

    public static void quadSingle(
            PoseStack.Pose pose,
            VertexConsumer vc,
            float x1, float y1, float z1, float u1, float v1,
            float x2, float y2, float z2, float u2, float v2,
            float x3, float y3, float z3, float u3, float v3,
            float x4, float y4, float z4, float u4, float v4,
            int r, int g, int b, int a,
            int light,
            float nx, float ny, float nz
    ) {
        emit(pose, vc, x1, y1, z1, u1, v1, r, g, b, a, light, nx, ny, nz);
        emit(pose, vc, x2, y2, z2, u2, v2, r, g, b, a, light, nx, ny, nz);
        emit(pose, vc, x3, y3, z3, u3, v3, r, g, b, a, light, nx, ny, nz);
        emit(pose, vc, x4, y4, z4, u4, v4, r, g, b, a, light, nx, ny, nz);
    }

    public static void triSingle(
            PoseStack.Pose pose,
            VertexConsumer vc,
            float x1, float y1, float z1, float u1, float v1,
            float x2, float y2, float z2, float u2, float v2,
            float x3, float y3, float z3, float u3, float v3,
            int r, int g, int b, int a,
            int light
    ) {
        float ux = x2 - x1, uy = y2 - y1, uz = z2 - z1;
        float vx = x3 - x1, vy = y3 - y1, vz = z3 - z1;
        float nx = uy * vz - uz * vy;
        float ny = uz * vx - ux * vz;
        float nz = ux * vy - uy * vx;
        float len = (float) Math.sqrt(nx * nx + ny * ny + nz * nz);
        if (len > 1e-5f) {
            nx /= len;
            ny /= len;
            nz /= len;
        }
        // Emit degenerate 4th vertex for QUADS pipeline compatibility
        emit(pose, vc, x1, y1, z1, u1, v1, r, g, b, a, light, nx, ny, nz);
        emit(pose, vc, x2, y2, z2, u2, v2, r, g, b, a, light, nx, ny, nz);
        emit(pose, vc, x3, y3, z3, u3, v3, r, g, b, a, light, nx, ny, nz);
        emit(pose, vc, x3, y3, z3, u3, v3, r, g, b, a, light, nx, ny, nz);
    }

    private static void emit(
            PoseStack.Pose pose,
            VertexConsumer vc,
            float x, float y, float z,
            float u, float v,
            int r, int g, int b, int a,
            int light,
            float nx, float ny, float nz
    ) {
        vc.addVertex(pose, x, y, z)
                .setColor(r, g, b, a)
                .setUv(u, v)
                .setOverlay(OverlayTexture.NO_OVERLAY)
                .setLight(light)
                .setNormal(pose, nx, ny, nz);
    }

    /**
     * Renders a smooth 3D spline tube through an array of {x, y, z, radius} knots.
     * Ideal for curved demon horns, dragon wing bones/fingers, tails, necks, and antennae.
     */
    public static void drawSplineTube(
            PoseStack.Pose pose,
            VertexConsumer vc,
            float[][] knots,
            int sides,
            int r, int g, int b, int a,
            int light
    ) {
        int n = knots.length;
        if (n < 2) return;

        TubeScratch sc = (n <= MAX_KNOTS && sides < MAX_SIDES) ? TUBE_SCRATCH.get() : null;
        float[][] ringX = sc != null ? sc.ringX : new float[n][sides + 1];
        float[][] ringY = sc != null ? sc.ringY : new float[n][sides + 1];
        float[][] ringZ = sc != null ? sc.ringZ : new float[n][sides + 1];
        float[][] normX = sc != null ? sc.normX : new float[n][sides + 1];
        float[][] normY = sc != null ? sc.normY : new float[n][sides + 1];
        float[][] normZ = sc != null ? sc.normZ : new float[n][sides + 1];

        for (int i = 0; i < n; i++) {
            int prev = Math.max(0, i - 1);
            int next = Math.min(n - 1, i + 1);
            float tx = knots[next][0] - knots[prev][0];
            float ty = knots[next][1] - knots[prev][1];
            float tz = knots[next][2] - knots[prev][2];
            float tLen = (float) Math.sqrt(tx * tx + ty * ty + tz * tz);
            if (tLen < 1e-5f) {
                tx = 0f;
                ty = 1f;
                tz = 0f;
            } else {
                tx /= tLen;
                ty /= tLen;
                tz /= tLen;
            }

            // Pick stable reference up vector not parallel to tangent
            float upX = Math.abs(ty) > 0.9f ? 1f : 0f;
            float upY = Math.abs(ty) > 0.9f ? 0f : 1f;
            float upZ = 0f;

            // u = normalize(cross(tangent, up))
            float ux = ty * upZ - tz * upY;
            float uy = tz * upX - tx * upZ;
            float uz = tx * upY - ty * upX;
            float uLen = (float) Math.sqrt(ux * ux + uy * uy + uz * uz);
            ux /= uLen;
            uy /= uLen;
            uz /= uLen;

            // w = cross(tangent, u)
            float wx = ty * uz - tz * uy;
            float wy = tz * ux - tx * uz;
            float wz = tx * uy - ty * ux;

            float cx = knots[i][0], cy = knots[i][1], cz = knots[i][2], rad = knots[i][3];
            for (int s = 0; s <= sides; s++) {
                double ang = (s * Math.PI * 2.0) / sides;
                float ca = (float) Math.cos(ang);
                float sa = (float) Math.sin(ang);
                float nx = ca * ux + sa * wx;
                float ny = ca * uy + sa * wy;
                float nz = ca * uz + sa * wz;
                normX[i][s] = nx;
                normY[i][s] = ny;
                normZ[i][s] = nz;
                ringX[i][s] = cx + nx * rad;
                ringY[i][s] = cy + ny * rad;
                ringZ[i][s] = cz + nz * rad;
            }
        }

        for (int i = 0; i < n - 1; i++) {
            float v0 = (float) i / (n - 1);
            float v1 = (float) (i + 1) / (n - 1);
            for (int s = 0; s < sides; s++) {
                float u0 = (float) s / sides;
                float u1 = (float) (s + 1) / sides;

                emit(pose, vc, ringX[i][s], ringY[i][s], ringZ[i][s], u0, v0, r, g, b, a, light, normX[i][s], normY[i][s], normZ[i][s]);
                emit(pose, vc, ringX[i][s + 1], ringY[i][s + 1], ringZ[i][s + 1], u1, v0, r, g, b, a, light, normX[i][s + 1], normY[i][s + 1], normZ[i][s + 1]);
                emit(pose, vc, ringX[i + 1][s + 1], ringY[i + 1][s + 1], ringZ[i + 1][s + 1], u1, v1, r, g, b, a, light, normX[i + 1][s + 1], normY[i + 1][s + 1], normZ[i + 1][s + 1]);
                emit(pose, vc, ringX[i + 1][s], ringY[i + 1][s], ringZ[i + 1][s], u0, v1, r, g, b, a, light, normX[i + 1][s], normY[i + 1][s], normZ[i + 1][s]);
            }
        }
    }

    /**
     * Renders a true 3D rounded tubular Torus (for smooth 3D Halos, Crown rims & Cyber Orbits).
     */
    public static void drawSmoothTorus(
            PoseStack.Pose pose,
            VertexConsumer vc,
            float majorRadius,
            float tubeRadius,
            int majorSegs,
            int minorSegs,
            int r, int g, int b, int a,
            int light
    ) {
        for (int i = 0; i < majorSegs; i++) {
            double a0 = (i * Math.PI * 2.0) / majorSegs;
            double a1 = ((i + 1) * Math.PI * 2.0) / majorSegs;
            float u0 = (float) i / majorSegs;
            float u1 = (float) (i + 1) / majorSegs;
            float cosA0 = (float) Math.cos(a0), sinA0 = (float) Math.sin(a0);
            float cosA1 = (float) Math.cos(a1), sinA1 = (float) Math.sin(a1);

            for (int j = 0; j < minorSegs; j++) {
                double b0 = (j * Math.PI * 2.0) / minorSegs;
                double b1 = ((j + 1) * Math.PI * 2.0) / minorSegs;
                float v0 = (float) j / minorSegs;
                float v1 = (float) (j + 1) / minorSegs;

                float cosB0 = (float) Math.cos(b0), sinB0 = (float) Math.sin(b0);
                float cosB1 = (float) Math.cos(b1), sinB1 = (float) Math.sin(b1);

                float r0 = majorRadius + tubeRadius * cosB0;
                float r1 = majorRadius + tubeRadius * cosB1;

                emit(pose, vc, r0 * cosA0, tubeRadius * sinB0, r0 * sinA0, u0, v0, r, g, b, a, light, cosB0 * cosA0, sinB0, cosB0 * sinA0);
                emit(pose, vc, r0 * cosA1, tubeRadius * sinB0, r0 * sinA1, u1, v0, r, g, b, a, light, cosB0 * cosA1, sinB0, cosB0 * sinA1);
                emit(pose, vc, r1 * cosA1, tubeRadius * sinB1, r1 * sinA1, u1, v1, r, g, b, a, light, cosB1 * cosA1, sinB1, cosB1 * sinA1);
                emit(pose, vc, r1 * cosA0, tubeRadius * sinB1, r1 * sinA0, u0, v1, r, g, b, a, light, cosB1 * cosA0, sinB1, cosB1 * sinA0);
            }
        }
    }

    /**
     * Renders a smooth UV-mapped 3D Ellipsoid / Sphere (for Drone hulls, Pet heads/bodies, Crown pearls).
     */
    public static void drawEllipsoid(
            PoseStack.Pose pose,
            VertexConsumer vc,
            float cx, float cy, float cz,
            float rx, float ry, float rz,
            int latSegs, int lonSegs,
            int r, int g, int b, int a,
            int light
    ) {
        for (int lat = 0; lat < latSegs; lat++) {
            double th0 = Math.PI * ((double) lat / latSegs - 0.5);
            double th1 = Math.PI * ((double) (lat + 1) / latSegs - 0.5);
            float v0 = (float) lat / latSegs;
            float v1 = (float) (lat + 1) / latSegs;

            float cosT0 = (float) Math.cos(th0), sinT0 = (float) Math.sin(th0);
            float cosT1 = (float) Math.cos(th1), sinT1 = (float) Math.sin(th1);

            for (int lon = 0; lon < lonSegs; lon++) {
                double ph0 = (lon * Math.PI * 2.0) / lonSegs;
                double ph1 = ((lon + 1) * Math.PI * 2.0) / lonSegs;
                float u0 = (float) lon / lonSegs;
                float u1 = (float) (lon + 1) / lonSegs;

                float cosP0 = (float) Math.cos(ph0), sinP0 = (float) Math.sin(ph0);
                float cosP1 = (float) Math.cos(ph1), sinP1 = (float) Math.sin(ph1);

                float nx00 = cosT0 * cosP0, ny00 = sinT0, nz00 = cosT0 * sinP0;
                float nx10 = cosT0 * cosP1, ny10 = sinT0, nz10 = cosT0 * sinP1;
                float nx11 = cosT1 * cosP1, ny11 = sinT1, nz11 = cosT1 * sinP1;
                float nx01 = cosT1 * cosP0, ny01 = sinT1, nz01 = cosT1 * sinP0;

                emit(pose, vc, cx + nx00 * rx, cy + ny00 * ry, cz + nz00 * rz, u0, v0, r, g, b, a, light, nx00, ny00, nz00);
                emit(pose, vc, cx + nx01 * rx, cy + ny01 * ry, cz + nz01 * rz, u0, v1, r, g, b, a, light, nx01, ny01, nz01);
                emit(pose, vc, cx + nx11 * rx, cy + ny11 * ry, cz + nz11 * rz, u1, v1, r, g, b, a, light, nx11, ny11, nz11);
                emit(pose, vc, cx + nx10 * rx, cy + ny10 * ry, cz + nz10 * rz, u1, v0, r, g, b, a, light, nx10, ny10, nz10);
            }
        }
    }

    /**
     * Renders a sculpted 3D curved & V-cambered individual feather blade mapped onto wing_feather.png.
     */
    public static void drawSculptedFeather(
            PoseStack.Pose pose,
            VertexConsumer vc,
            float length,
            float halfWidth,
            float archBendY,
            float camberZ,
            int r, int g, int b, int a,
            int light
    ) {
        int segs = 5;
        for (int i = 0; i < segs; i++) {
            float t0 = (float) i / segs;
            float t1 = (float) (i + 1) / segs;

            float x0 = t0 * length;
            float x1 = t1 * length;
            float bend0 = t0 * t0 * archBendY;
            float bend1 = t1 * t1 * archBendY;
            float cz0 = (float) Math.sin(t0 * Math.PI) * camberZ;
            float cz1 = (float) Math.sin(t1 * Math.PI) * camberZ;

            // Left vane (-halfWidth -> 0) and Right vane (0 -> +halfWidth) meet at raised central quill ridge
            quadDoubleSided(
                    pose, vc,
                    x0, bend0 - halfWidth, 0f, 0.0f, t0,
                    x0, bend0, cz0, 0.5f, t0,
                    x1, bend1, cz1, 0.5f, t1,
                    x1, bend1 - halfWidth, 0f, 0.0f, t1,
                    r, g, b, a, light
            );
            quadDoubleSided(
                    pose, vc,
                    x0, bend0, cz0, 0.5f, t0,
                    x0, bend0 + halfWidth, 0f, 1.0f, t0,
                    x1, bend1 + halfWidth, 0f, 1.0f, t1,
                    x1, bend1, cz1, 0.5f, t1,
                    (int) (r * 0.93f), (int) (g * 0.93f), (int) (b * 0.93f), a, light
            );
        }
    }

    /**
     * Renders a subdivided 3D billowing dragon wing membrane panel between two 3D bone rays
     * (spine0..tip0 and spine1..tip1), mapped onto wing_dragon.png.
     */
    public static void drawWingMembraneWeb(
            PoseStack.Pose pose,
            VertexConsumer vc,
            float r0x, float r0y, float r0z,
            float t0x, float t0y, float t0z,
            float r1x, float r1y, float r1z,
            float t1x, float t1y, float t1z,
            float billowZ,
            float uStart, float uEnd,
            int r, int g, int b, int a,
            int light
    ) {
        int uSteps = 4;
        int vSteps = 5;
        for (int iu = 0; iu < uSteps; iu++) {
            float fu0 = (float) iu / uSteps;
            float fu1 = (float) (iu + 1) / uSteps;
            float texU0 = uStart + fu0 * (uEnd - uStart);
            float texU1 = uStart + fu1 * (uEnd - uStart);

            for (int iv = 0; iv < vSteps; iv++) {
                float fv0 = (float) iv / vSteps;
                float fv1 = (float) (iv + 1) / vSteps;

                float p00x, p00y, p00z, p10x, p10y, p10z, p11x, p11y, p11z, p01x, p01y, p01z;
                float[] pt = WEB_PT.get();
                evalWebPoint(r0x, r0y, r0z, t0x, t0y, t0z, r1x, r1y, r1z, t1x, t1y, t1z, fu0, fv0, billowZ, pt);
                p00x = pt[0]; p00y = pt[1]; p00z = pt[2];
                evalWebPoint(r0x, r0y, r0z, t0x, t0y, t0z, r1x, r1y, r1z, t1x, t1y, t1z, fu1, fv0, billowZ, pt);
                p10x = pt[0]; p10y = pt[1]; p10z = pt[2];
                evalWebPoint(r0x, r0y, r0z, t0x, t0y, t0z, r1x, r1y, r1z, t1x, t1y, t1z, fu1, fv1, billowZ, pt);
                p11x = pt[0]; p11y = pt[1]; p11z = pt[2];
                evalWebPoint(r0x, r0y, r0z, t0x, t0y, t0z, r1x, r1y, r1z, t1x, t1y, t1z, fu0, fv1, billowZ, pt);
                p01x = pt[0]; p01y = pt[1]; p01z = pt[2];

                quadDoubleSided(
                        pose, vc,
                        p00x, p00y, p00z, texU0, fv0,
                        p10x, p10y, p10z, texU1, fv0,
                        p11x, p11y, p11z, texU1, fv1,
                        p01x, p01y, p01z, texU0, fv1,
                        r, g, b, a, light
                );
            }
        }
    }

    private static void evalWebPoint(
            float r0x, float r0y, float r0z,
            float t0x, float t0y, float t0z,
            float r1x, float r1y, float r1z,
            float t1x, float t1y, float t1z,
            float u, float v, float billowZ,
            float[] out
    ) {
        float ax = r0x + (t0x - r0x) * v;
        float ay = r0y + (t0y - r0y) * v;
        float az = r0z + (t0z - r0z) * v;

        float bx = r1x + (t1x - r1x) * v;
        float by = r1y + (t1y - r1y) * v;
        float bz = r1z + (t1z - r1z) * v;

        float dome = (float) (Math.sin(u * Math.PI) * Math.sin(v * Math.PI)) * billowZ;
        out[0] = ax + (bx - ax) * u;
        out[1] = ay + (by - ay) * u;
        out[2] = az + (bz - az) * u + dome;
    }

    /**
     * Renders a true faceted 3D bipyramid Gemstone / Diamond Crystal mapped onto crystal_facet.png.
     */
    public static void drawDiamondCrystal(
            PoseStack.Pose pose,
            VertexConsumer vc,
            float cx, float cy, float cz,
            float radius,
            float halfHeight,
            int sides,
            int r, int g, int b, int a,
            int light
    ) {
        for (int i = 0; i < sides; i++) {
            double a0 = (i * Math.PI * 2.0) / sides;
            double a1 = ((i + 1) * Math.PI * 2.0) / sides;
            float x0 = cx + (float) Math.cos(a0) * radius;
            float z0 = cz + (float) Math.sin(a0) * radius;
            float x1 = cx + (float) Math.cos(a1) * radius;
            float z1 = cz + (float) Math.sin(a1) * radius;

            int shadeR = (i % 2 == 0) ? r : Math.max(0, (int) (r * 0.85f));
            int shadeG = (i % 2 == 0) ? g : Math.max(0, (int) (g * 0.85f));
            int shadeB = (i % 2 == 0) ? b : Math.max(0, (int) (b * 0.85f));

            // Upper pyramid facet
            triSingle(pose, vc,
                    cx, cy - halfHeight, cz, 0.5f, 0.0f,
                    x1, cy, z1, 1.0f, 0.5f,
                    x0, cy, z0, 0.0f, 0.5f,
                    shadeR, shadeG, shadeB, a, light);
            // Lower pyramid facet
            triSingle(pose, vc,
                    cx, cy + halfHeight, cz, 0.5f, 1.0f,
                    x0, cy, z0, 0.0f, 0.5f,
                    x1, cy, z1, 1.0f, 0.5f,
                    (int) (shadeR * 0.88f), (int) (shadeG * 0.88f), (int) (shadeB * 0.88f), a, light);
        }
    }

    /**
     * Renders a true 3D beveled 5-pointed Star with raised front & back center peaks.
     */
    public static void draw3DStar(
            PoseStack.Pose pose,
            VertexConsumer vc,
            float cx, float cy, float cz,
            float outerR, float innerR, float halfThick,
            int r, int g, int b, int a,
            int light
    ) {
        int pts = 10;
        for (int i = 0; i < pts; i++) {
            double a0 = (i * Math.PI * 2.0) / pts - Math.PI / 2.0;
            double a1 = ((i + 1) * Math.PI * 2.0) / pts - Math.PI / 2.0;
            float rad0 = (i % 2 == 0) ? outerR : innerR;
            float rad1 = ((i + 1) % 2 == 0) ? outerR : innerR;

            float x0 = cx + (float) Math.cos(a0) * rad0;
            float y0 = cy + (float) Math.sin(a0) * rad0;
            float x1 = cx + (float) Math.cos(a1) * rad1;
            float y1 = cy + (float) Math.sin(a1) * rad1;

            // Front bevel facet
            triSingle(pose, vc, cx, cy, cz - halfThick, 0.5f, 0.5f, x0, y0, cz, 0.0f, 0.0f, x1, y1, cz, 1.0f, 0.0f, r, g, b, a, light);
            // Back bevel facet
            triSingle(pose, vc, cx, cy, cz + halfThick, 0.5f, 0.5f, x1, y1, cz, 1.0f, 1.0f, x0, y0, cz, 0.0f, 1.0f, (int) (r * 0.88f), (int) (g * 0.88f), (int) (b * 0.88f), a, light);
        }
    }

    /**
     * Renders a flowing 3D wavy conical spirit cloak/skirt around Y axis.
     */
    public static void drawWavySpiritCloak(
            PoseStack.Pose pose,
            VertexConsumer vc,
            float topY, float botY,
            float topR, float botR,
            int segs,
            double time,
            int r, int g, int b, int a,
            int light
    ) {
        int rings = 4;
        for (int ri = 0; ri < rings; ri++) {
            float v0 = (float) ri / rings;
            float v1 = (float) (ri + 1) / rings;
            float y0 = topY + (botY - topY) * v0;
            float y1 = topY + (botY - topY) * v1;
            float rad0 = topR + (botR - topR) * v0;
            float rad1 = topR + (botR - topR) * v1;

            for (int s = 0; s < segs; s++) {
                double a0 = (s * Math.PI * 2.0) / segs;
                double a1 = ((s + 1) * Math.PI * 2.0) / segs;
                float u0 = (float) s / segs;
                float u1 = (float) (s + 1) / segs;

                float w00 = (float) Math.sin(a0 * 3.0 + time * 4.5) * 0.022f * v0;
                float w10 = (float) Math.sin(a1 * 3.0 + time * 4.5) * 0.022f * v0;
                float w11 = (float) Math.sin(a1 * 3.0 + time * 4.5) * 0.028f * v1;
                float w01 = (float) Math.sin(a0 * 3.0 + time * 4.5) * 0.028f * v1;

                quadDoubleSided(
                        pose, vc,
                        (float) Math.cos(a0) * (rad0 + w00), y0, (float) Math.sin(a0) * (rad0 + w00), u0, v0,
                        (float) Math.cos(a1) * (rad0 + w10), y0, (float) Math.sin(a1) * (rad0 + w10), u1, v0,
                        (float) Math.cos(a1) * (rad1 + w11), y1, (float) Math.sin(a1) * (rad1 + w11), u1, v1,
                        (float) Math.cos(a0) * (rad1 + w01), y1, (float) Math.sin(a0) * (rad1 + w01), u0, v1,
                        r, g, b, (int) (a * (1.0f - v1 * 0.35f)), light
                );
            }
        }
    }

    /**
     * UV-mapped shaded 3D box (full 0..1 texture mapping per face).
     */
    public static void drawTexturedBox(
            PoseStack.Pose pose,
            VertexConsumer vc,
            float x1, float y1, float z1,
            float x2, float y2, float z2,
            int r, int g, int b, int a,
            int light
    ) {
        int topR = Math.min(255, (int) (r * 1.08f)), topG = Math.min(255, (int) (g * 1.08f)), topB = Math.min(255, (int) (b * 1.08f));
        int sideR = (int) (r * 0.88f), sideG = (int) (g * 0.88f), sideB = (int) (b * 0.88f);
        int botR = (int) (r * 0.74f), botG = (int) (g * 0.74f), botB = (int) (b * 0.74f);

        quadSingle(pose, vc, x1, y1, z1, 0, 0, x2, y1, z1, 1, 0, x2, y2, z1, 1, 1, x1, y2, z1, 0, 1, r, g, b, a, light, 0, 0, -1);
        quadSingle(pose, vc, x2, y1, z2, 0, 0, x1, y1, z2, 1, 0, x1, y2, z2, 1, 1, x2, y2, z2, 0, 1, r, g, b, a, light, 0, 0, 1);
        quadSingle(pose, vc, x1, y1, z2, 0, 0, x2, y1, z2, 1, 0, x2, y1, z1, 1, 1, x1, y1, z1, 0, 1, topR, topG, topB, a, light, 0, -1, 0);
        quadSingle(pose, vc, x1, y2, z1, 0, 0, x2, y2, z1, 1, 0, x2, y2, z2, 1, 1, x1, y2, z2, 0, 1, botR, botG, botB, a, light, 0, 1, 0);
        quadSingle(pose, vc, x1, y1, z2, 0, 0, x1, y1, z1, 1, 0, x1, y2, z1, 1, 1, x1, y2, z2, 0, 1, sideR, sideG, sideB, a, light, -1, 0, 0);
        quadSingle(pose, vc, x2, y1, z1, 0, 0, x2, y1, z2, 1, 0, x2, y2, z2, 1, 1, x2, y2, z1, 0, 1, sideR, sideG, sideB, a, light, 1, 0, 0);
    }

    /**
     * Crisp 4-quadrant Minecraft pixel-art voxel cuboid with authentic per-face directional shading
     * and a 0.002f UV inset to prevent quadrant seam bleeding.
     */
    public static void drawVoxelBox(
            PoseStack.Pose pose,
            VertexConsumer vc,
            float x1, float y1, float z1,
            float x2, float y2, float z2,
            int qx, int qy,
            int r, int g, int b, int a,
            int light
    ) {
        float minX = Math.min(x1, x2);
        float minY = Math.min(y1, y2);
        float minZ = Math.min(z1, z2);
        float maxX = Math.max(x1, x2);
        float maxY = Math.max(y1, y2);
        float maxZ = Math.max(z1, z2);

        float u0 = (qx & 1) * 0.5f + 0.002f;
        float u1 = (qx & 1) * 0.5f + 0.498f;
        float v0 = (qy & 1) * 0.5f + 0.002f;
        float v1 = (qy & 1) * 0.5f + 0.498f;

        int topR = Math.min(255, (int) (r * 1.06f)), topG = Math.min(255, (int) (g * 1.06f)), topB = Math.min(255, (int) (b * 1.06f));
        int frontR = Math.min(255, (int) (r * 0.98f)), frontG = Math.min(255, (int) (g * 0.98f)), frontB = Math.min(255, (int) (b * 0.98f));
        int backR = (int) (r * 0.90f), backG = (int) (g * 0.90f), backB = (int) (b * 0.90f);
        int sideR = (int) (r * 0.83f), sideG = (int) (g * 0.83f), sideB = (int) (b * 0.83f);
        int botR = (int) (r * 0.68f), botG = (int) (g * 0.68f), botB = (int) (b * 0.68f);

        // Front (-Z)
        quadSingle(pose, vc, minX, minY, minZ, u0, v0, maxX, minY, minZ, u1, v0, maxX, maxY, minZ, u1, v1, minX, maxY, minZ, u0, v1, frontR, frontG, frontB, a, light, 0, 0, -1);
        // Back (+Z)
        quadSingle(pose, vc, maxX, minY, maxZ, u0, v0, minX, minY, maxZ, u1, v0, minX, maxY, maxZ, u1, v1, maxX, maxY, maxZ, u0, v1, backR, backG, backB, a, light, 0, 0, 1);
        // Top (-Y in PlayerModel space)
        quadSingle(pose, vc, minX, minY, maxZ, u0, v0, maxX, minY, maxZ, u1, v0, maxX, minY, minZ, u1, v1, minX, minY, minZ, u0, v1, topR, topG, topB, a, light, 0, -1, 0);
        // Bottom (+Y)
        quadSingle(pose, vc, minX, maxY, minZ, u0, v0, maxX, maxY, minZ, u1, v0, maxX, maxY, maxZ, u1, v1, minX, maxY, maxZ, u0, v1, botR, botG, botB, a, light, 0, 1, 0);
        // Left (-X)
        quadSingle(pose, vc, minX, minY, maxZ, u0, v0, minX, minY, minZ, u1, v0, minX, maxY, minZ, u1, v1, minX, maxY, maxZ, u0, v1, sideR, sideG, sideB, a, light, -1, 0, 0);
        // Right (+X)
        quadSingle(pose, vc, maxX, minY, minZ, u0, v0, maxX, minY, maxZ, u1, v0, maxX, maxY, maxZ, u1, v1, maxX, maxY, minZ, u0, v1, sideR, sideG, sideB, a, light, 1, 0, 0);
    }

    /**
     * Converts a 4x4 atlas tile index (tx, ty in 0..3) to inset UV bounds {u0, v0, u1, v1}.
     * Uses a 0.005f inset so linear/bilinear filtering never bleeds across neighboring tiles.
     */
    private static void tileBounds(int tx, int ty, float[] out) {
        out[0] = (tx & 3) * 0.25f + 0.005f;
        out[1] = (ty & 3) * 0.25f + 0.005f;
        out[2] = ((tx & 3) + 1) * 0.25f - 0.005f;
        out[3] = ((ty & 3) + 1) * 0.25f - 0.005f;
    }

    private static void quadShaded(
            PoseStack.Pose pose,
            VertexConsumer vc,
            float x1, float y1, float z1, float u1, float v1,
            float x2, float y2, float z2, float u2, float v2,
            float x3, float y3, float z3, float u3, float v3,
            float x4, float y4, float z4, float u4, float v4,
            int r, int g, int b, int a,
            int light
    ) {
        float ux = x2 - x1, uy = y2 - y1, uz = z2 - z1;
        float vx = x4 - x1, vy = y4 - y1, vz = z4 - z1;
        float nx = uy * vz - uz * vy;
        float ny = uz * vx - ux * vz;
        float nz = ux * vy - uy * vx;
        float len = (float) Math.sqrt(nx * nx + ny * ny + nz * nz);
        if (len > 1e-5f) {
            nx /= len;
            ny /= len;
            nz /= len;
        } else {
            nx = 0f;
            ny = -1f;
            nz = 0f;
        }
        quadSingle(pose, vc, x1, y1, z1, u1, v1, x2, y2, z2, u2, v2, x3, y3, z3, u3, v3, x4, y4, z4, u4, v4, r, g, b, a, light, nx, ny, nz);
    }

    /**
     * Sculpted tapered trapezoidal 3D armor plate / frustum with separate UV tiles
     * for front (-Z), back (+Z), and side/top/bottom faces inside a 4x4 128x128 atlas.
     * Coordinates are in PlayerModel space (+Y DOWN, -Z FRONT).
     */
    public static void drawSculptedPlate(
            PoseStack.Pose pose,
            VertexConsumer vc,
            float topW, float topD, float topOffX, float topOffZ, float yTop,
            float botW, float botD, float botOffX, float botOffZ, float yBot,
            int frontTx, int frontTy,
            int backTx, int backTy,
            int sideTx, int sideTy,
            int r, int g, int b, int a,
            int light
    ) {
        float thw = topW * 0.5f, thd = topD * 0.5f;
        float bhw = botW * 0.5f, bhd = botD * 0.5f;

        // Top corners (yTop < yBot in PlayerModel space)
        float tlfX = topOffX - thw, tlfZ = topOffZ - thd;
        float trfX = topOffX + thw, trfZ = topOffZ - thd;
        float trbX = topOffX + thw, trbZ = topOffZ + thd;
        float tlbX = topOffX - thw, tlbZ = topOffZ + thd;

        // Bottom corners
        float blfX = botOffX - bhw, blfZ = botOffZ - bhd;
        float brfX = botOffX + bhw, brfZ = botOffZ - bhd;
        float brbX = botOffX + bhw, brbZ = botOffZ + bhd;
        float blbX = botOffX - bhw, blbZ = botOffZ + bhd;

        float[] f = new float[4];
        float[] bk = new float[4];
        float[] sd = new float[4];
        tileBounds(frontTx, frontTy, f);
        tileBounds(backTx, backTy, bk);
        tileBounds(sideTx, sideTy, sd);

        int topR = Math.min(255, (int) (r * 1.07f)), topG = Math.min(255, (int) (g * 1.07f)), topB = Math.min(255, (int) (b * 1.07f));
        int frontR = Math.min(255, (int) (r * 0.99f)), frontG = Math.min(255, (int) (g * 0.99f)), frontB = Math.min(255, (int) (b * 0.99f));
        int backR = (int) (r * 0.91f), backG = (int) (g * 0.91f), backB = (int) (b * 0.91f);
        int sideR = (int) (r * 0.84f), sideG = (int) (g * 0.84f), sideB = (int) (b * 0.84f);
        int botR = (int) (r * 0.70f), botG = (int) (g * 0.70f), botB = (int) (b * 0.70f);

        // Front (-Z)
        quadShaded(pose, vc, tlfX, yTop, tlfZ, f[0], f[1], trfX, yTop, trfZ, f[2], f[1], brfX, yBot, brfZ, f[2], f[3], blfX, yBot, blfZ, f[0], f[3], frontR, frontG, frontB, a, light);
        // Back (+Z)
        quadShaded(pose, vc, trbX, yTop, trbZ, bk[0], bk[1], tlbX, yTop, tlbZ, bk[2], bk[1], blbX, yBot, blbZ, bk[2], bk[3], brbX, yBot, brbZ, bk[0], bk[3], backR, backG, backB, a, light);
        // Top (-Y)
        quadShaded(pose, vc, tlbX, yTop, tlbZ, sd[0], sd[1], trbX, yTop, trbZ, sd[2], sd[1], trfX, yTop, trfZ, sd[2], sd[3], tlfX, yTop, tlfZ, sd[0], sd[3], topR, topG, topB, a, light);
        // Bottom (+Y)
        quadShaded(pose, vc, blfX, yBot, blfZ, sd[0], sd[1], brfX, yBot, brfZ, sd[2], sd[1], brbX, yBot, brbZ, sd[2], sd[3], blbX, yBot, blbZ, sd[0], sd[3], botR, botG, botB, a, light);
        // Left (-X)
        quadShaded(pose, vc, tlbX, yTop, tlbZ, sd[0], sd[1], tlfX, yTop, tlfZ, sd[2], sd[1], blfX, yBot, blfZ, sd[2], sd[3], blbX, yBot, blbZ, sd[0], sd[3], sideR, sideG, sideB, a, light);
        // Right (+X)
        quadShaded(pose, vc, trfX, yTop, trfZ, sd[0], sd[1], trbX, yTop, trbZ, sd[2], sd[1], brbX, yBot, brbZ, sd[2], sd[3], brfX, yBot, brfZ, sd[0], sd[3], sideR, sideG, sideB, a, light);
    }

    /**
     * Smooth 3D spline tube with UVs mapped cleanly inside atlas tile (tx, ty)
     * and smooth start->end RGB color gradient (for curved horns, beaks, tails, runners & spider legs).
     */
    public static void drawTileSplineTube(
            PoseStack.Pose pose,
            VertexConsumer vc,
            float[][] knots,
            int sides,
            int tx, int ty,
            int r0, int g0, int b0,
            int r1, int g1, int b1,
            int a,
            int light
    ) {
        int n = knots.length;
        if (n < 2) return;

        TubeScratch sc = (n <= MAX_KNOTS && sides < MAX_SIDES) ? TUBE_SCRATCH.get() : null;
        float[][] ringX = sc != null ? sc.ringX : new float[n][sides + 1];
        float[][] ringY = sc != null ? sc.ringY : new float[n][sides + 1];
        float[][] ringZ = sc != null ? sc.ringZ : new float[n][sides + 1];
        float[][] normX = sc != null ? sc.normX : new float[n][sides + 1];
        float[][] normY = sc != null ? sc.normY : new float[n][sides + 1];
        float[][] normZ = sc != null ? sc.normZ : new float[n][sides + 1];

        for (int i = 0; i < n; i++) {
            int prev = Math.max(0, i - 1);
            int next = Math.min(n - 1, i + 1);
            float tdx = knots[next][0] - knots[prev][0];
            float tdy = knots[next][1] - knots[prev][1];
            float tdz = knots[next][2] - knots[prev][2];
            float tLen = (float) Math.sqrt(tdx * tdx + tdy * tdy + tdz * tdz);
            if (tLen < 1e-5f) {
                tdx = 0f; tdy = 1f; tdz = 0f;
            } else {
                tdx /= tLen; tdy /= tLen; tdz /= tLen;
            }
            float upX = Math.abs(tdy) > 0.9f ? 1f : 0f;
            float upY = Math.abs(tdy) > 0.9f ? 0f : 1f;
            float ux = tdy * 0f - tdz * upY;
            float uy = tdz * upX - tdx * 0f;
            float uz = tdx * upY - tdy * upX;
            float uLen = (float) Math.sqrt(ux * ux + uy * uy + uz * uz);
            ux /= uLen; uy /= uLen; uz /= uLen;
            float wx = tdy * uz - tdz * uy;
            float wy = tdz * ux - tdx * uz;
            float wz = tdx * uy - tdy * ux;

            float cx = knots[i][0], cy = knots[i][1], cz = knots[i][2], rad = knots[i][3];
            for (int s = 0; s <= sides; s++) {
                double ang = (s * Math.PI * 2.0) / sides;
                float ca = (float) Math.cos(ang), sa = (float) Math.sin(ang);
                float nx = ca * ux + sa * wx, ny = ca * uy + sa * wy, nz = ca * uz + sa * wz;
                normX[i][s] = nx; normY[i][s] = ny; normZ[i][s] = nz;
                ringX[i][s] = cx + nx * rad; ringY[i][s] = cy + ny * rad; ringZ[i][s] = cz + nz * rad;
            }
        }

        float[] tb = new float[4];
        tileBounds(tx, ty, tb);
        for (int i = 0; i < n - 1; i++) {
            float k0 = (float) i / (n - 1);
            float k1 = (float) (i + 1) / (n - 1);
            float v0 = tb[1] + k0 * (tb[3] - tb[1]);
            float v1 = tb[1] + k1 * (tb[3] - tb[1]);
            int cr0 = (int) (r0 + (r1 - r0) * k0), cg0 = (int) (g0 + (g1 - g0) * k0), cb0 = (int) (b0 + (b1 - b0) * k0);
            int cr1 = (int) (r0 + (r1 - r0) * k1), cg1 = (int) (g0 + (g1 - g0) * k1), cb1 = (int) (b0 + (b1 - b0) * k1);
            for (int s = 0; s < sides; s++) {
                float u0 = tb[0] + ((float) s / sides) * (tb[2] - tb[0]);
                float u1 = tb[0] + ((float) (s + 1) / sides) * (tb[2] - tb[0]);
                emit(pose, vc, ringX[i][s], ringY[i][s], ringZ[i][s], u0, v0, cr0, cg0, cb0, a, light, normX[i][s], normY[i][s], normZ[i][s]);
                emit(pose, vc, ringX[i][s + 1], ringY[i][s + 1], ringZ[i][s + 1], u1, v0, cr0, cg0, cb0, a, light, normX[i][s + 1], normY[i][s + 1], normZ[i][s + 1]);
                emit(pose, vc, ringX[i + 1][s + 1], ringY[i + 1][s + 1], ringZ[i + 1][s + 1], u1, v1, cr1, cg1, cb1, a, light, normX[i + 1][s + 1], normY[i + 1][s + 1], normZ[i + 1][s + 1]);
                emit(pose, vc, ringX[i + 1][s], ringY[i + 1][s], ringZ[i + 1][s], u0, v1, cr1, cg1, cb1, a, light, normX[i + 1][s], normY[i + 1][s], normZ[i + 1][s]);
            }
        }
        // Cap ends cleanly so open horn/beak/leg tips never show hollow holes
        float[] tip = knots[n - 1];
        float[] base = knots[0];
        for (int s = 0; s < sides; s++) {
            float u = tb[0] + 0.5f * (tb[2] - tb[0]);
            if (tip[3] > 0.002f) {
                triSingle(pose, vc, ringX[n - 1][s], ringY[n - 1][s], ringZ[n - 1][s], u, tb[3],
                        ringX[n - 1][s + 1], ringY[n - 1][s + 1], ringZ[n - 1][s + 1], u, tb[3],
                        tip[0], tip[1], tip[2], u, tb[3], r1, g1, b1, a, light);
            }
            if (base[3] > 0.002f) {
                triSingle(pose, vc, ringX[0][s + 1], ringY[0][s + 1], ringZ[0][s + 1], u, tb[1],
                        ringX[0][s], ringY[0][s], ringZ[0][s], u, tb[1],
                        base[0], base[1], base[2], u, tb[1], r0, g0, b0, a, light);
            }
        }
    }

    /**
     * Smooth 3D Ellipsoid mapped cleanly inside atlas tile (tx, ty) so domes,
     * lenses, animal bodies/heads, owl breasts, gift sacks & spider abdomens never bleed across tiles.
     */
    public static void drawTileEllipsoid(
            PoseStack.Pose pose,
            VertexConsumer vc,
            float cx, float cy, float cz,
            float rx, float ry, float rz,
            int latSegs, int lonSegs,
            int tx, int ty,
            int r, int g, int b, int a,
            int light
    ) {
        float[] tb = new float[4];
        tileBounds(tx, ty, tb);
        for (int lat = 0; lat < latSegs; lat++) {
            double th0 = Math.PI * ((double) lat / latSegs - 0.5);
            double th1 = Math.PI * ((double) (lat + 1) / latSegs - 0.5);
            float v0 = tb[1] + ((float) lat / latSegs) * (tb[3] - tb[1]);
            float v1 = tb[1] + ((float) (lat + 1) / latSegs) * (tb[3] - tb[1]);
            float cosT0 = (float) Math.cos(th0), sinT0 = (float) Math.sin(th0);
            float cosT1 = (float) Math.cos(th1), sinT1 = (float) Math.sin(th1);
            for (int lon = 0; lon < lonSegs; lon++) {
                double ph0 = (lon * Math.PI * 2.0) / lonSegs;
                double ph1 = ((lon + 1) * Math.PI * 2.0) / lonSegs;
                float u0 = tb[0] + ((float) lon / lonSegs) * (tb[2] - tb[0]);
                float u1 = tb[0] + ((float) (lon + 1) / lonSegs) * (tb[2] - tb[0]);
                float cosP0 = (float) Math.cos(ph0), sinP0 = (float) Math.sin(ph0);
                float cosP1 = (float) Math.cos(ph1), sinP1 = (float) Math.sin(ph1);

                float nx00 = cosT0 * cosP0, ny00 = sinT0, nz00 = cosT0 * sinP0;
                float nx10 = cosT0 * cosP1, ny10 = sinT0, nz10 = cosT0 * sinP1;
                float nx11 = cosT1 * cosP1, ny11 = sinT1, nz11 = cosT1 * sinP1;
                float nx01 = cosT1 * cosP0, ny01 = sinT1, nz01 = cosT1 * sinP0;

                emit(pose, vc, cx + nx00 * rx, cy + ny00 * ry, cz + nz00 * rz, u0, v0, r, g, b, a, light, nx00, ny00, nz00);
                emit(pose, vc, cx + nx01 * rx, cy + ny01 * ry, cz + nz01 * rz, u0, v1, r, g, b, a, light, nx01, ny01, nz01);
                emit(pose, vc, cx + nx11 * rx, cy + ny11 * ry, cz + nz11 * rz, u1, v1, r, g, b, a, light, nx11, ny11, nz11);
                emit(pose, vc, cx + nx10 * rx, cy + ny10 * ry, cz + nz10 * rz, u1, v0, r, g, b, a, light, nx10, ny10, nz10);
            }
        }
    }

    /**
     * Smooth 3D Torus mapped cleanly inside atlas tile (tx, ty), centered at (cx, cy, cz) lying in XZ plane.
     */
    public static void drawTileTorus(
            PoseStack.Pose pose,
            VertexConsumer vc,
            float cx, float cy, float cz,
            float majorRadius, float tubeRadius,
            int majorSegs, int minorSegs,
            int tx, int ty,
            int r, int g, int b, int a,
            int light
    ) {
        float[] tb = new float[4];
        tileBounds(tx, ty, tb);
        for (int i = 0; i < majorSegs; i++) {
            double a0 = (i * Math.PI * 2.0) / majorSegs;
            double a1 = ((i + 1) * Math.PI * 2.0) / majorSegs;
            float u0 = tb[0] + ((float) i / majorSegs) * (tb[2] - tb[0]);
            float u1 = tb[0] + ((float) (i + 1) / majorSegs) * (tb[2] - tb[0]);
            float cosA0 = (float) Math.cos(a0), sinA0 = (float) Math.sin(a0);
            float cosA1 = (float) Math.cos(a1), sinA1 = (float) Math.sin(a1);
            for (int j = 0; j < minorSegs; j++) {
                double b0 = (j * Math.PI * 2.0) / minorSegs;
                double b1 = ((j + 1) * Math.PI * 2.0) / minorSegs;
                float v0 = tb[1] + ((float) j / minorSegs) * (tb[3] - tb[1]);
                float v1 = tb[1] + ((float) (j + 1) / minorSegs) * (tb[3] - tb[1]);
                float cosB0 = (float) Math.cos(b0), sinB0 = (float) Math.sin(b0);
                float cosB1 = (float) Math.cos(b1), sinB1 = (float) Math.sin(b1);
                float r0 = majorRadius + tubeRadius * cosB0;
                float r1 = majorRadius + tubeRadius * cosB1;
                emit(pose, vc, cx + r0 * cosA0, cy + tubeRadius * sinB0, cz + r0 * sinA0, u0, v0, r, g, b, a, light, cosB0 * cosA0, sinB0, cosB0 * sinA0);
                emit(pose, vc, cx + r0 * cosA1, cy + tubeRadius * sinB0, cz + r0 * sinA1, u1, v0, r, g, b, a, light, cosB0 * cosA1, sinB0, cosB0 * sinA1);
                emit(pose, vc, cx + r1 * cosA1, cy + tubeRadius * sinB1, cz + r1 * sinA1, u1, v1, r, g, b, a, light, cosB1 * cosA1, sinB1, cosB1 * sinA1);
                emit(pose, vc, cx + r1 * cosA0, cy + tubeRadius * sinB1, cz + r1 * sinA0, u0, v1, r, g, b, a, light, cosB1 * cosA0, sinB1, cosB1 * sinA0);
            }
        }
    }

    /**
     * Faceted 3D bipyramid crystal mapped cleanly inside atlas tile (tx, ty).
     */
    public static void drawTileDiamondCrystal(
            PoseStack.Pose pose,
            VertexConsumer vc,
            float cx, float cy, float cz,
            float radius, float halfHeight,
            int sides,
            int tx, int ty,
            int r, int g, int b, int a,
            int light
    ) {
        float[] tb = new float[4];
        tileBounds(tx, ty, tb);
        float um = (tb[0] + tb[2]) * 0.5f;
        float vm = (tb[1] + tb[3]) * 0.5f;
        for (int i = 0; i < sides; i++) {
            double a0 = (i * Math.PI * 2.0) / sides;
            double a1 = ((i + 1) * Math.PI * 2.0) / sides;
            float x0 = cx + (float) Math.cos(a0) * radius, z0 = cz + (float) Math.sin(a0) * radius;
            float x1 = cx + (float) Math.cos(a1) * radius, z1 = cz + (float) Math.sin(a1) * radius;
            int sr = (i % 2 == 0) ? r : Math.max(0, (int) (r * 0.84f));
            int sg = (i % 2 == 0) ? g : Math.max(0, (int) (g * 0.84f));
            int sb = (i % 2 == 0) ? b : Math.max(0, (int) (b * 0.84f));
            triSingle(pose, vc, cx, cy - halfHeight, cz, um, tb[1], x1, cy, z1, tb[2], vm, x0, cy, z0, tb[0], vm, sr, sg, sb, a, light);
            triSingle(pose, vc, cx, cy + halfHeight, cz, um, tb[3], x0, cy, z0, tb[0], vm, x1, cy, z1, tb[2], vm, (int) (sr * 0.86f), (int) (sg * 0.86f), (int) (sb * 0.86f), a, light);
        }
    }

    /**
     * Tapered 3D feather / wing-fin blade mapped inside atlas tile (tx, ty), extending along +X.
     */
    public static void drawTileFeatherBlade(
            PoseStack.Pose pose,
            VertexConsumer vc,
            float length, float width, float archY, float sweepZ,
            int tx, int ty,
            int r, int g, int b, int a,
            int light
    ) {
        float[] tb = new float[4];
        tileBounds(tx, ty, tb);
        int segs = 4;
        for (int i = 0; i < segs; i++) {
            float t0 = (float) i / segs;
            float t1 = (float) (i + 1) / segs;
            float hw0 = (float) Math.sin(Math.pow(t0, 0.7) * Math.PI * 0.88 + 0.12) * width * 0.5f;
            float hw1 = (float) Math.sin(Math.pow(t1, 0.7) * Math.PI * 0.88 + 0.12) * width * 0.5f;
            if (i == segs - 1) hw1 = width * 0.04f;
            float x0 = t0 * length, x1 = t1 * length;
            float y0 = t0 * t0 * archY, y1 = t1 * t1 * archY;
            float z0 = t0 * t0 * sweepZ, z1 = t1 * t1 * sweepZ;
            float u0 = tb[0] + t0 * (tb[2] - tb[0]);
            float u1 = tb[0] + t1 * (tb[2] - tb[0]);
            quadDoubleSided(pose, vc,
                    x0, y0 - hw0, z0, u0, tb[1],
                    x1, y1 - hw1, z1, u1, tb[1],
                    x1, y1 + hw1, z1, u1, tb[3],
                    x0, y0 + hw0, z0, u0, tb[3],
                    r, g, b, a, light);
        }
    }

    /**
     * Flowing wavy conical cloak/skirt around Y axis mapped strictly inside atlas tile (tx, ty)
     * with full alpha preserved (safe for RenderTypes.entityCutout atlases).
     */
    public static void drawTileWavySpiritCloak(
            PoseStack.Pose pose,
            VertexConsumer vc,
            float topY, float botY,
            float topR, float botR,
            int segs,
            double time,
            int tx, int ty,
            int r, int g, int b, int a,
            int light
    ) {
        float[] tb = new float[4];
        tileBounds(tx, ty, tb);
        int rings = 4;
        for (int ri = 0; ri < rings; ri++) {
            float k0 = (float) ri / rings;
            float k1 = (float) (ri + 1) / rings;
            float v0 = tb[1] + k0 * (tb[3] - tb[1]);
            float v1 = tb[1] + k1 * (tb[3] - tb[1]);
            float y0 = topY + (botY - topY) * k0;
            float y1 = topY + (botY - topY) * k1;
            float rad0 = topR + (botR - topR) * k0;
            float rad1 = topR + (botR - topR) * k1;

            for (int s = 0; s < segs; s++) {
                double a0 = (s * Math.PI * 2.0) / segs;
                double a1 = ((s + 1) * Math.PI * 2.0) / segs;
                float u0 = tb[0] + ((float) s / segs) * (tb[2] - tb[0]);
                float u1 = tb[0] + ((float) (s + 1) / segs) * (tb[2] - tb[0]);

                float w00 = (float) Math.sin(a0 * 3.0 + time * 4.5) * 0.022f * k0;
                float w10 = (float) Math.sin(a1 * 3.0 + time * 4.5) * 0.022f * k0;
                float w11 = (float) Math.sin(a1 * 3.0 + time * 4.5) * 0.028f * k1;
                float w01 = (float) Math.sin(a0 * 3.0 + time * 4.5) * 0.028f * k1;

                quadDoubleSided(
                        pose, vc,
                        (float) Math.cos(a0) * (rad0 + w00), y0, (float) Math.sin(a0) * (rad0 + w00), u0, v0,
                        (float) Math.cos(a1) * (rad0 + w10), y0, (float) Math.sin(a1) * (rad0 + w10), u1, v0,
                        (float) Math.cos(a1) * (rad1 + w11), y1, (float) Math.sin(a1) * (rad1 + w11), u1, v1,
                        (float) Math.cos(a0) * (rad1 + w01), y1, (float) Math.sin(a0) * (rad1 + w01), u0, v1,
                        r, g, b, a, light
                );
            }
        }
    }
}
