import json
EG, SD, AM, HL = "#E76F51", "#2A9D8F", "#FFD60A", "#9B5DE5"
MUNDO=[-170,-58,170,78]; REG=[22,10,42,32]; ZONA=[29.5,18.5,38,25.5]; BT=[32.85,20.4,34.45,23.3]
L1899={"puntos":[[24.7,22],[36.88,22]],"desde":0,"hasta":0.01,"color":"#FFFFFF","flecha":False}
P1902=[[31.0,22.0],[33.18,22.0],[33.3,21.9],[33.44,21.8],[33.56,21.71],[33.72,21.73],[33.87,21.75],[34.0,21.77],[34.08,22.0],
 [34.15,22.19],[34.32,22.23],[34.5,22.26],[34.68,22.3],[34.78,22.5],[34.86,22.68],[34.94,22.86],[35.21,22.79],[35.35,22.9],[35.49,23.02],[35.62,23.14]]
def l1902(d=0,h=0.01): return {"puntos":P1902,"desde":d,"hasta":h,"color":AM,"punteada":True,"flecha":False,"ancho":7}
def base(*extra): return [{"pais":"EGY","color":EG},{"pais":"SDN","color":SD}]+list(extra)
PBT={"nombre":"Bir Tawil","lon":33.63,"lat":21.87,"desde":0,"lado":"abajo","tam":50}
esc=[
 (0,1.74,{"mapa":{"desde":MUNDO,"hasta":REG,"mover":[0,1.5],"resaltar":[{"pais":"EGY","color":EG,"desde":0.42},{"pais":"SDN","color":SD,"desde":1.06}]}},"Entre o Egito e o Sudão,"),
 (1.74,3.44,{"mapa":{"desde":REG,"hasta":ZONA,"resaltar":base({"pais":"BRT","color":AM,"desde":0.5})}},"existe um pedaço de deserto"),
 (3.44,5.24,{"capas":[{"imagen":"img/A_fondo.png","profundidad":0.35},{"imagen":"img/A_frente.png","profundidad":1}],"movimiento":"acercar","texto":"NENHUM PAÍS QUER"},"que nenhum país do mundo quer."),
 (5.24,7.06,{"mapa":{"desde":ZONA,"hasta":BT,"mover":[0,1.2],"resaltar":base({"pais":"BRT","color":AM}),"puntos":[dict(PBT,desde=0.6)]}},"Ele se chama Bir Tawil e tem"),
 (7.06,9.82,{"mapa":{"desde":BT,"hasta":[32.6,20.2,34.7,23.5],"resaltar":base({"pais":"BRT","color":AM}),"puntos":[dict(PBT,pulso=True)]},"texto":"2.060 KM²"},"dois mil e sessenta quilômetros quadrados."),
 (9.82,12.2,{"mapa":{"hasta":[-47.7,-24.6,-45.5,-22.5],"puntos":[{"nombre":"São Paulo","lon":-46.63,"lat":-23.55,"desde":0,"lado":"abajo"}],
   "superponer":[{"pais":"BRT","origen":[33.63,21.86],"a":[-46.63,-23.55],"desde":0.4,"duracion":1.1,"color":AM}]}},"É maior que a cidade de São Paulo."),
 (12.2,14.52,{"imagen":"img/C.png","movimiento":"acercar","corte":"j"},"Tudo começou com duas linhas."),
 (14.52,16.96,{"mapa":{"hasta":[24,16,40,28],"resaltar":base(),"rutas":[dict(L1899,desde=0.4,hasta=2.0)]},"texto":"1899"},"Em 1899,"),
 (16.96,19.58,{"imagen":"img/D.png","movimiento":"izquierda"},"os britânicos dividiram a região com uma régua,"),
 (19.58,21.44,{"mapa":{"desde":[24,16,40,28],"hasta":[30,19.8,37.5,24.3],"resaltar":base(),"rutas":[L1899],
   "etiquetas":[{"texto":"22° N","lon":31.2,"lat":22.28,"color":"#FFFFFF","tam":48}]},"texto":"PARALELO 22"},"no paralelo 22."),
 (21.44,23.44,{"mapa":{"hasta":[30,19.8,37.5,24.3],"resaltar":base(),"rutas":[L1899,l1902(0.5,1.9)]},"texto":"1902"},"Três anos depois, desenharam outra fronteira,"),
 (23.44,25.86,{"capas":[{"imagen":"img/E_fondo.png","profundidad":0.3},{"imagen":"img/E_frente.png","profundidad":1}],"movimiento":"derecha"},"seguindo as terras das tribos."),
 (25.86,28.8,{"mapa":{"hasta":[32.4,20.3,35.0,23.6],"resaltar":base({"pais":"BRT","color":SD,"desde":1.6}),"rutas":[L1899],"puntos":[dict(PBT,pulso=False)]}},"Pela primeira linha, Bir Tawil é do Sudão."),
 (28.8,30.48,{"corte":"j","mapa":{"hasta":[32.4,20.3,35.0,23.6],"resaltar":base({"pais":"BRT","color":EG,"desde":0.2}),"rutas":[L1899,l1902()],"puntos":[dict(PBT,pulso=False)]}},"Pela segunda, é do Egito."),
 (30.48,33.56,{"mapa":{"desde":[32.4,20.3,35.0,23.6],"hasta":[32.5,20.5,38.0,24.0],"resaltar":base({"pais":"BRT","color":EG},{"pais":"Halayib Triangle","color":HL,"desde":1.7}),"rutas":[L1899,l1902()]}},"Só que a segunda linha também mudou outro pedaço."),
 (33.56,37.34,{"mapa":{"desde":[32.5,20.5,38.0,24.0],"hasta":[34.0,21.4,37.4,23.7],"mover":[0,1.2],"resaltar":base({"pais":"BRT","color":EG},{"pais":"Halayib Triangle","color":HL}),
   "puntos":[{"nombre":"Hala'ib","lon":36.64,"lat":22.22,"desde":0.6,"lado":"izquierda"}],"etiquetas":[{"texto":"MAR VERMELHO","lon":36.25,"lat":23.45,"color":"#CFE6F2","tam":40,"desde":2.2}]},"texto":"20.580 KM²"},"O triângulo de Hala'ib, dez vezes maior e com saída para o mar."),
 (37.34,39.42,{"imagen":"img/F.png","movimiento":"acercar"},"Os dois países querem Hala'ib."),
 (39.42,40.82,{"mapa":{"hasta":[31.8,20.4,37.4,24.0],"resaltar":base({"pais":"BRT","color":AM},{"pais":"Halayib Triangle","color":EG}),"puntos":[dict(PBT,pulso=True)]}},"E quem aceitar Bir Tawil"),
 (40.82,43.44,{"mapa":{"hasta":[31.8,20.4,37.4,24.0],"resaltar":base({"pais":"BRT","color":AM},{"pais":"Halayib Triangle","color":EG,"hasta":1.3},{"pais":"Halayib Triangle","color":SD,"desde":1.5}),"rutas":[l1902(0,1.3)]}},"aceita a linha que entrega Hala'ib ao vizinho."),
 (43.44,46.08,{"capas":[{"imagen":"img/A_fondo.png","profundidad":0.35},{"imagen":"img/A_frente.png","profundidad":1}],"movimiento":"alejar"},"Por isso ninguém reclama esse deserto."),
 (46.08,49.8,{"capas":[{"imagen":"img/G_fondo.png","profundidad":0.3},{"imagen":"img/G_frente.png","profundidad":1}],"movimiento":"derecha","texto":"2014"},"Em 2014, um pai americano cruzou o deserto,"),
 (49.8,50.94,{"capas":[{"imagen":"img/H_fondo.png","profundidad":0.3},{"imagen":"img/H_frente.png","profundidad":1}],"movimiento":"acercar"},"fincou uma bandeira"),
 (50.94,53.88,{"imagen":"img/I.png","movimiento":"acercar"},"e declarou que a filha de sete anos agora era princesa."),
 (53.88,56.84,{"mapa":{"desde":BT,"hasta":MUNDO,"mover":[0.3,2.9],"resaltar":[{"pais":"EGY","color":EG,"hasta":2.0},{"pais":"SDN","color":SD,"hasta":2.0},{"pais":"BRT","color":AM}],"puntos":[dict(PBT,pulso=False)]}},"Nenhum governo reconheceu. E até hoje,"),
]
cfg={"nombre":"bir-tawil","formato":"vertical","audio":"voz.mp3","color_resalte":"#FFD60A","escenas":[]}
for i,(a,b,d,dice) in enumerate(esc):
    e={"id":i+1,"inicio":a,"fin":b}; e.update(d); e["dice"]=dice; cfg["escenas"].append(e)
cfg["escenas"][-1]["fin"]=56.84
json.dump(cfg,open("escenas.json","w"),ensure_ascii=False,indent=1)
print(len(esc))
