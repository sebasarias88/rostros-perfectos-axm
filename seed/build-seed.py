"""Builds seed/seed.sql with default data. Every value marked needs_review=1
is a placeholder until Natalia confirms prices, durations and texts."""
import json

out = []
def q(v):
    if v is None: return 'NULL'
    if isinstance(v, bool): return '1' if v else '0'
    if isinstance(v, (int, float)): return str(int(v))
    return "'" + str(v).replace("'", "''") + "'"
def ins(table, rows):
    for r in rows:
        cols = ', '.join(r.keys())
        vals = ', '.join(q(v) for v in r.values())
        out.append(f"INSERT OR REPLACE INTO {table} ({cols}) VALUES ({vals});")

settings = {
  'business': {'name': 'Rostros Perfectos AXM', 'legalName': 'Natalia Ortiz Centro Estético', 'owner': 'Natalia Ortiz',
               'phone': '573142860940', 'whatsapp': '573142860940', 'instagram': 'rostrosperfectosaxm',
               'address': 'Calle 3 Norte #18-49, local 2', 'city': 'Armenia', 'region': 'Quindío', 'country': 'CO'},
  'booking': {'slotStepMin': 15, 'minNoticeHours': 3, 'maxDaysAhead': 60, 'allowClientReschedule': True,
              'rescheduleLimitHours': 24, 'requiresApproval': False},
  'deposit': {'enabled': True, 'mode': 'manual_proof', 'defaultPct': 30,
              'accounts': [{'method': 'nequi', 'holder': 'Natalia Ortiz', 'number': '3142860940'}],
              'policy': 'Para separar tu cita se abona el 30%. Si cancelas con menos de 24 horas, el abono no es reembolsable.'},
  'reminders': {'dayBeforeHour': 9, 'winBackDays': 90, 'birthdayEnabled': True},
}
ins('settings', [{'key': k, 'value': json.dumps(v, ensure_ascii=False)} for k, v in settings.items()])

hours = [(0, 0, 0, True), (1, 540, 1140, False), (2, 540, 1140, False), (3, 540, 1140, False),
         (4, 540, 1140, False), (5, 540, 1140, False), (6, 540, 1020, False)]
ins('business_hours', [{'weekday': w, 'opens_at': o, 'closes_at': c, 'is_closed': x} for w, o, c, x in hours])

ins('staff', [{'id': 'staff-natalia', 'name': 'Natalia Ortiz', 'role': 'owner', 'phone': '573142860940',
               'color': '#D91F3A', 'commission_pct': 0, 'is_active': True}])

ins('resources', [
  {'id': 'res-bed-1', 'name': 'Camilla 1', 'kind': 'bed', 'is_active': True},
  {'id': 'res-bed-2', 'name': 'Camilla 2', 'kind': 'bed', 'is_active': True},
  {'id': 'res-tanning', 'name': 'Cámara de bronceado', 'kind': 'tanning_booth', 'is_active': True},
  {'id': 'res-laser', 'name': 'Equipo láser', 'kind': 'laser', 'is_active': True},
])

cats = [
  ('cat-mirada', 'mirada', 'Mirada', 'Extensiones de pestañas diseñadas según la forma de tus ojos.', 1),
  ('cat-cejas', 'cejas', 'Cejas', 'Diseño, depilación y henna para enmarcar tu rostro.', 2),
  ('cat-piel', 'piel', 'Piel', 'Estética facial para una piel limpia y luminosa.', 3),
  ('cat-cuerpo', 'cuerpo', 'Cuerpo', 'Bronceado brasilero y depilación láser.', 4),
  ('cat-armonizacion', 'armonizacion', 'Armonización', 'Servicios internos (no se muestran en la web).', 5),
]
ins('service_categories', [{'id': i, 'slug': s, 'name': n, 'description': d, 'sort_order': o} for i, s, n, d, o in cats])

def svc(id, cat, slug, name, short, desc, dur, price, *, frm=False, dep=0, public=True, new=False, res='bed',
        touch=None, consent=False, order=0, faq=None):
    return {'id': id, 'category_id': cat, 'slug': slug, 'name': name, 'short_description': short,
            'description': desc, 'duration_min': dur, 'buffer_min': 10, 'price_cop': price, 'is_price_from': frm,
            'deposit_cop': dep, 'is_public': public, 'is_active': True, 'is_new': new, 'resource_kind': res,
            'touch_up_days': touch, 'requires_consent': consent,
            'faq': json.dumps(faq or [], ensure_ascii=False), 'sort_order': order, 'needs_review': True}

lash_faq = [{'q': '¿Cuánto duran?', 'a': 'Entre 3 y 4 semanas con buenos cuidados. Recomendamos retoque cada 15 a 21 días.'},
            {'q': '¿Dañan mis pestañas naturales?', 'a': 'No. Usamos fibras tecnológicas livianas y un diseño según el grosor de tu pestaña.'},
            {'q': '¿Cómo llego a la cita?', 'a': 'Sin maquillaje en los ojos y sin pestañina.'}]
services = [
  svc('svc-lash-classic', 'cat-mirada', 'pestanas-pelo-a-pelo', 'Pestañas pelo a pelo', 'Técnica clásica, acabado natural.',
      'Una extensión por cada pestaña natural. El resultado más natural, como si fueran tuyas con pestañina.', 120, 120000,
      dep=36000, touch=18, order=1, faq=lash_faq),
  svc('svc-lash-hawaiian', 'cat-mirada', 'pestanas-volumen-hawaiano', 'Volumen hawaiano', 'Más ligeras, con volumen suave.',
      'Abanicos ligeros que dan volumen sin peso sobre tu pestaña natural.', 150, 150000, dep=45000, touch=18, order=2, faq=lash_faq),
  svc('svc-lash-brazilian', 'cat-mirada', 'pestanas-volumen-brasilero', 'Volumen brasilero', 'Mirada intensa y definida.',
      'Fibras en forma de Y que crean una mirada llena y con textura.', 150, 150000, dep=45000, touch=18, order=3, faq=lash_faq),
  svc('svc-lash-aura', 'cat-mirada', 'pestanas-efecto-aura', 'Efecto Aura', 'Volumen ligero con un halo luminoso.',
      'Fibras ultralivianas con colocación estratégica para un acabado suave, esponjoso y luminoso.', 150, 170000,
      dep=51000, new=True, touch=18, order=4, faq=lash_faq),
  svc('svc-lash-refill', 'cat-mirada', 'retoque-de-pestanas', 'Retoque de pestañas', 'Mantén tu set como el primer día.',
      'Reponemos las extensiones que se cayeron con el ciclo natural de tus pestañas.', 75, 70000, frm=True, touch=18, order=5),
  svc('svc-brow-design', 'cat-cejas', 'diseno-de-cejas', 'Diseño y depilación de cejas', 'Cejas a la medida de tu rostro.',
      'Medimos tus proporciones y diseñamos una ceja que te favorezca.', 45, 35000, touch=21, order=1),
  svc('svc-brow-henna', 'cat-cejas', 'cejas-en-henna', 'Cejas en henna', 'Definición y color que duran.',
      'Diseño, depilación y sombreado en henna para una ceja definida y natural.', 60, 55000, touch=21, order=2),
  svc('svc-facial-cleansing', 'cat-piel', 'limpieza-facial', 'Limpieza facial profunda', 'Piel limpia, luminosa y fresca.',
      'Limpieza, extracción, exfoliación e hidratación según tu tipo de piel.', 75, 120000, touch=30, order=1),
  svc('svc-tanning', 'cat-cuerpo', 'bronceado-brasilero', 'Bronceado brasilero', 'En cámara, dorado y parejo.',
      'Sesión en cámara de bronceado para un tono dorado uniforme, sin marcas.', 20, 100000, new=True,
      res='tanning_booth', touch=10, order=1),
  svc('svc-laser', 'cat-cuerpo', 'depilacion-laser', 'Depilación láser', 'Por zonas, con plan de sesiones.',
      'Depilación láser por zonas. Te hacemos un plan y te recordamos cada sesión.', 30, 80000, frm=True,
      res='laser', touch=30, consent=True, order=2),
  # Internal-only services: bookable and accounted in the panel, never published.
  svc('svc-int-lips', 'cat-armonizacion', 'aumento-de-labios', 'Aumento de labios', 'Servicio interno.', None, 60, 450000,
      public=False, consent=True, order=1),
  svc('svc-int-lip-hydration', 'cat-armonizacion', 'hidratacion-de-labios', 'Hidratación de labios', 'Servicio interno.', None, 45, None,
      public=False, consent=True, order=2),
  svc('svc-int-rhino', 'cat-armonizacion', 'rinomodelacion', 'Rinomodelación', 'Servicio interno.', None, 60, None,
      public=False, consent=True, order=3),
  svc('svc-int-toxin', 'cat-armonizacion', 'toxina-botulinica', 'Toxina botulínica', 'Servicio interno.', None, 45, None,
      public=False, consent=True, touch=150, order=4),
  svc('svc-int-harmonization', 'cat-armonizacion', 'armonizacion-facial', 'Armonización facial', 'Servicio interno.', None, 90, None,
      public=False, consent=True, order=5),
  svc('svc-int-assessment', 'cat-armonizacion', 'valoracion', 'Valoración', 'Servicio interno.', None, 30, 0,
      public=False, order=6),
]
ins('services', services)
ins('service_staff', [{'service_id': s['id'], 'staff_id': 'staff-natalia'} for s in services])

ins('packages', [
  {'id': 'pkg-laser-6', 'service_id': 'svc-laser', 'name': 'Plan láser 6 sesiones', 'sessions': 6, 'price_cop': 420000,
   'valid_days': 365, 'is_public': True, 'is_active': True},
  {'id': 'pkg-tanning-4', 'service_id': 'svc-tanning', 'name': 'Bronceado 4 sesiones', 'sessions': 4, 'price_cop': 360000,
   'valid_days': 120, 'is_public': True, 'is_active': True},
])

ins('consent_templates', [
  {'id': 'consent-general', 'name': 'Consentimiento general', 'is_active': True,
   'body': 'Declaro que recibí información clara sobre el procedimiento, sus cuidados y posibles efectos, que respondí con la verdad sobre mi estado de salud y que autorizo su realización. (Texto de ejemplo: reemplazar por el texto revisado por el centro.)'},
  {'id': 'consent-laser', 'name': 'Consentimiento depilación láser', 'category_id': 'cat-cuerpo', 'is_active': True,
   'body': 'Declaro que no estoy expuesta al sol en los días previos y que informé medicamentos fotosensibilizantes. (Texto de ejemplo: reemplazar por el texto revisado por el centro.)'},
])

ins('expense_categories', [{'id': f'exp-{i}', 'name': n, 'kind': k} for i, (n, k) in enumerate([
  ('Arriendo', 'fixed'), ('Servicios públicos', 'fixed'), ('Internet y teléfono', 'fixed'), ('Nómina', 'fixed'),
  ('Insumos', 'variable'), ('Comisiones', 'variable'), ('Publicidad', 'variable'), ('Mantenimiento de equipos', 'variable'),
  ('Capacitaciones', 'variable'), ('Otros', 'variable')], start=1)])

ins('products', [
  {'id': 'prd-lash-fibers', 'name': 'Fibras tecnológicas (bandeja)', 'unit': 'bandeja', 'stock_qty': 10, 'min_qty': 3,
   'unit_cost_cop': 25000, 'tracks_lots': False, 'is_active': True, 'needs_review': True},
  {'id': 'prd-lash-glue', 'name': 'Pegante para pestañas', 'unit': 'frasco', 'stock_qty': 4, 'min_qty': 2,
   'unit_cost_cop': 60000, 'tracks_lots': True, 'is_active': True, 'needs_review': True},
  {'id': 'prd-henna', 'name': 'Henna para cejas', 'unit': 'unidad', 'stock_qty': 5, 'min_qty': 2,
   'unit_cost_cop': 40000, 'tracks_lots': True, 'is_active': True, 'needs_review': True},
  {'id': 'prd-gloves', 'name': 'Guantes de nitrilo (caja)', 'unit': 'caja', 'stock_qty': 6, 'min_qty': 2,
   'unit_cost_cop': 28000, 'tracks_lots': False, 'is_active': True, 'needs_review': True},
])

ins('courses', [
  {'id': 'course-lash-classic', 'slug': 'curso-pestanas-pelo-a-pelo', 'name': 'Curso de pestañas: técnica clásica y fibras tecnológicas',
   'short_description': 'Aprende desde cero con práctica en modelo real.',
   'description': 'Cinco días de teoría y práctica: diseño según la forma del ojo, aislamiento, pegado, cuidados y cómo emprender.',
   'duration_days': 5, 'price_cop': None, 'includes_kit': True, 'is_public': True, 'needs_review': True},
  {'id': 'course-lip-hydration', 'slug': 'capacitacion-hidratacion-de-labios', 'name': 'Capacitación en hidratación de labios',
   'short_description': 'Incluye kit completo.', 'description': None, 'duration_days': 1, 'price_cop': None,
   'includes_kit': True, 'is_public': False, 'needs_review': True},
])

with open('seed/seed.sql', 'w') as f:
    f.write('-- Default data for Rostros Perfectos AXM. Values with needs_review = 1 are placeholders.\n')
    f.write('\n'.join(out) + '\n')
print(len(out), 'statements')
