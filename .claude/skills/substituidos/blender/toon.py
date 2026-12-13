"""SUBSTITUÍDOS — utilidades de estilo cel-shaded para Blender (4.0+; Eevee).

Uso dentro de um script de cena:
    import sys, os
    sys.path.insert(0, "<caminho até esta pasta>")
    from toon import configurar_render, material_toon, aplicar_outline, ativar_freestyle

    configurar_render(bpy.context.scene)                     # 1920x1080, 24 fps, Eevee
    mat = material_toon("PROTAGONISTA_camisa", (0.16, 0.32, 0.62))
    obj.data.materials.append(mat)
    aplicar_outline(obj, espessura=0.006)                    # casca invertida (personagens/props)
    ativar_freestyle(bpy.context.scene, espessura_px=1.4)    # opcional: silhuetas do cenário

Notas:
- Shader to RGB só funciona em Eevee; em Cycles o material cai num difuso comum.
- Espessura da casca em metros (0.004–0.008 para pessoas a 2–4 m da câmera ≈ 1–3 px em 1080p).
  Ajustar por plano se a câmera estiver muito perto/longe, mantendo a aparência constante.
- O outline usa um material preto-azulado único (OUTLINE_SUBSTITUIDOS) para todos os objetos.
"""
import bpy

COR_OUTLINE = (0.035, 0.035, 0.05, 1.0)


def configurar_render(scene, largura=1920, altura=1080, fps=24, borrador=False):
    scene.render.engine = "BLENDER_EEVEE_NEXT" if "BLENDER_EEVEE_NEXT" in {
        e.identifier for e in bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items
    } else "BLENDER_EEVEE"
    scene.render.resolution_x = largura
    scene.render.resolution_y = altura
    scene.render.resolution_percentage = 50 if borrador else 100
    scene.render.fps = fps
    scene.render.fps_base = 1
    scene.view_settings.view_transform = "Standard"  # Filmic/AgX lavam as faixas do toon
    scene.view_settings.look = "None"
    ee = scene.eevee
    if hasattr(ee, "taa_render_samples"):
        ee.taa_render_samples = 16 if borrador else 64  # antialiasing (preferência: máxima nitidez)
    if hasattr(ee, "shadow_pool_size"):
        ee.shadow_pool_size = "1024"
    # sombras suaves (penumbra pelo tamanho da luz) e oclusão/GI rápida para dar profundidade
    for attr, val in (("shadow_ray_count", 2), ("shadow_step_count", 6), ("use_fast_gi", True),
                      ("fast_gi_distance", 0.6), ("fast_gi_quality", 0.25)):
        if hasattr(ee, attr):
            setattr(ee, attr, val)
    for attr in ("use_soft_shadows", "use_gtao"):
        if hasattr(ee, attr):
            setattr(ee, attr, True)


def material_toon(nome, cor_base, cor_sombra=None, cor_meia=None, faixas=(0.33, 0.62), suave=False,
                  borda=0.035, brilho=0.10, oclusao=0.30):
    """Material cel-shaded de 3 faixas (sombra, meia-sombra, luz) + faixa de brilho estreita.

    Volume sem perder o desenho: as bordas entre faixas têm uma transição curta (`borda`, ou mais
    larga se `suave`), a faixa de luz ganha um brilho leve no topo (`brilho`) e a oclusão ambiente
    escurece cantos e contatos (`oclusao`, 0 = desligada). Reutiliza se já existir com o mesmo nome."""
    if nome in bpy.data.materials:
        return bpy.data.materials[nome]
    r, g, b = cor_base[:3]
    cor_sombra = cor_sombra or (r * 0.42, g * 0.42, b * 0.5)          # sombra levemente fria
    cor_meia = cor_meia or (r * 0.72, g * 0.72, b * 0.76)
    cor_luz = tuple(min(1.0, c * (1 + brilho) + 0.02 * brilho) for c in (r, g, b))
    w = borda * (2.2 if suave else 1.0)

    m = bpy.data.materials.new(nome)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    dif = nt.nodes.new("ShaderNodeBsdfDiffuse")
    dif.inputs["Color"].default_value = (1, 1, 1, 1)
    s2r = nt.nodes.new("ShaderNodeShaderToRGB")
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.interpolation = "LINEAR"
    els = ramp.color_ramp.elements
    pontos = [(0.0, cor_sombra), (faixas[0] - w, cor_sombra), (faixas[0] + w, cor_meia),
              (faixas[1] - w, cor_meia), (faixas[1] + w, (r, g, b))]
    if brilho > 0:
        pontos += [(0.86, (r, g, b)), (0.86 + w, cor_luz)]
    els[0].position, els[0].color = pontos[0][0], (*pontos[0][1], 1)
    els[1].position, els[1].color = pontos[-1][0], (*pontos[-1][1], 1)
    for pos, cor in pontos[1:-1]:
        e = els.new(pos)
        e.color = (*cor, 1)
    emis = nt.nodes.new("ShaderNodeEmission")
    nt.links.new(dif.outputs[0], s2r.inputs[0])
    nt.links.new(s2r.outputs["Color"], ramp.inputs["Fac"])
    cor_final = ramp.outputs["Color"]
    if oclusao > 0:
        ao = nt.nodes.new("ShaderNodeAmbientOcclusion")
        ao.inputs["Distance"].default_value = 0.35
        ao.samples = 8
        mapa = nt.nodes.new("ShaderNodeMapRange")          # AO 0..1 -> (1-oclusao)..1
        mapa.inputs["To Min"].default_value = 1.0 - oclusao
        nt.links.new(ao.outputs["AO"], mapa.inputs["Value"])
        mult = nt.nodes.new("ShaderNodeMix")
        mult.data_type = "RGBA"
        mult.blend_type = "MULTIPLY"
        mult.inputs["Factor"].default_value = 1.0
        nt.links.new(cor_final, mult.inputs["A"])
        nt.links.new(mapa.outputs["Result"], mult.inputs["B"])
        cor_final = mult.outputs["Result"]
    nt.links.new(cor_final, emis.inputs["Color"])
    nt.links.new(emis.outputs[0], out.inputs["Surface"])
    m["substituidos_toon"] = True
    return m


def _material_outline():
    nome = "OUTLINE_SUBSTITUIDOS"
    if nome in bpy.data.materials:
        return bpy.data.materials[nome]
    m = bpy.data.materials.new(nome)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Color"].default_value = COR_OUTLINE
    nt.links.new(em.outputs[0], out.inputs["Surface"])
    m.use_backface_culling = True
    if hasattr(m, "use_backface_culling_shadow"):
        m.use_backface_culling_shadow = True
    if hasattr(m, "shadow_method"):
        m.shadow_method = "NONE"
    return m


def aplicar_outline(obj, espessura=0.006):
    """Casca invertida: Solidify com normais invertidas e material de outline (slot extra)."""
    if obj.type != "MESH" or "OUTLINE" in obj.modifiers:
        return
    mat = _material_outline()
    obj.data.materials.append(mat)
    mod = obj.modifiers.new("OUTLINE", "SOLIDIFY")
    mod.thickness = -abs(espessura)     # para fora
    mod.offset = 1.0
    mod.use_flip_normals = True
    mod.use_rim = False
    mod.material_offset = len(obj.data.materials) - 1
    mod.use_quality_normals = True


def ativar_freestyle(scene, espessura_px=1.4):
    """Linhas de silhueta/vinco para o cenário (espessura constante em pixels)."""
    scene.render.use_freestyle = True
    scene.render.line_thickness_mode = "ABSOLUTE"
    scene.render.line_thickness = espessura_px
    vl = scene.view_layers[0]
    vl.use_freestyle = True
    fs = vl.freestyle_settings
    ls = fs.linesets[0] if fs.linesets else fs.linesets.new("SUBSTITUIDOS")
    ls.select_by_visibility = True
    ls.select_silhouette = True
    ls.select_border = True
    ls.select_crease = True
    ls.linestyle.color = COR_OUTLINE[:3]
    ls.linestyle.thickness = espessura_px
