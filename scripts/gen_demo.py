import json, random
random.seed(7)
models = {
 "Hyundai": [("Tucson","2021-2024","N9"),("Santa Fe","2018-2023","S1"),("Elantra","2020-2024","AA"),("Sonata","2019-2023","L1"),("Creta","2021-2024","BV"),("Accent","2018-2022","H5"),("Palisade","2019-2024","S8")],
 "Kia": [("Sportage","2021-2024","R2"),("Rio","2018-2023","H0"),("K5","2020-2024","L2"),("Sorento","2020-2024","P2"),("Seltos","2019-2024","Q5"),("Cerato","2018-2023","M6"),("Carnival","2020-2024","R0")],
}
parts = [
 ("Бампер передний","bumper",86511,(140000,320000),""),
 ("Бампер задний","bumper",86611,(120000,290000),""),
 ("Фара левая LED","headlight",92101,(260000,620000),"L"),
 ("Фара правая LED","headlight",92102,(260000,620000),"R"),
 ("Фонарь задний левый","taillight",92401,(90000,230000),"L"),
 ("Капот","hood",66400,(150000,340000),""),
 ("Крыло переднее левое","fender",66311,(60000,140000),"L"),
 ("Крыло переднее правое","fender",66321,(60000,140000),"R"),
 ("Зеркало левое с поворотником","mirror",87610,(90000,210000),"L"),
 ("Решётка радиатора","grille",86350,(70000,190000),""),
 ("Дверь передняя левая","door",76003,(180000,380000),"L"),
 ("Радиатор охлаждения","cooling",25310,(70000,160000),""),
 ("Противотуманная фара","fog",92201,(25000,70000),"L"),
 ("Усилитель бампера","reinforcement",86530,(40000,95000),""),
]
cities=["Шымкент","Алматы","Астана","Караганда","Павлодар"]
conds=["new_orig","new_orig","used_orig","used_orig","new_copy"]
out=[];i=1
for brand,ms in models.items():
  for (m,yrs,code) in ms:
    for p in random.sample(parts,6):
      name,cat,base,(lo,hi),side=p
      cond=random.choice(conds)
      price=round(random.randint(lo,hi)*(0.55 if cond=="used_orig" else 0.4 if cond=="new_copy" else 1),-3)
      stock={c:random.choice([0,0,1,1,2,3]) for c in cities}
      if sum(stock.values())==0: stock["Шымкент"]=2
      y1,y2=yrs.split("-")
      out.append(dict(id=i,title=f"{name} {brand} {m} {yrs}",oem=f"{base}-{code}{random.randint(0,9)}{random.randint(0,9)}0",brand=brand,model=m,year_from=int(y1),year_to=int(y2),category=cat,side=side,condition=cond,price=price,old_price=round(price*1.15,-3) if random.random()<.25 else 0,stock=stock,description="Оригинальная деталь из Кореи. Проверена перед отправкой, без скрытых дефектов. Подходит для указанных годов выпуска — уточните по VIN у менеджера." if cond!="new_copy" else "Качественный аналог (Тайвань/Корея). Посадка как у оригинала.",images=[],status="active",created_at=f"2026-12-0{random.randint(1,6)}"))
      i+=1
json.dump(out,open("public/assets/demo.json","w"),ensure_ascii=False)
print(len(out))
