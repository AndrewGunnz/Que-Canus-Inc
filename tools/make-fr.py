#!/usr/bin/env python3
"""Regenerate fr/index.html from index.html.

The French page is the English page with a fixed list of (English, French)
string replacements applied, plus path fixes for the /fr/ folder. Keep both
pages structurally identical by editing index.html, then run from the repo root:

    python3 tools/make-fr.py && node tools/build-team.mjs

When you add English copy, add its French pair to `pairs` below; the script
prints any English it suspects was left untranslated. The team section is not
translated here: build-team.mjs writes it into both pages from content/team.json.
"""
import os
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import re,sys
s=open('index.html').read()
pairs=[
('<html lang="en-CA">','<html lang="fr-CA">'),
('<title>Que-Canus Inc. · General freight trucking, Saint-Lazare QC</title>','<title>Que-Canus inc. · Camionnage de marchandises générales, Saint-Lazare QC</title>'),
('content="Que-Canus Inc. has hauled general freight out of Saint-Lazare, Québec since 1986. Full and partial loads, railcar rental, and one accountable team from quote to signed bill of lading."','content="Que-Canus inc. transporte des marchandises générales à partir de Saint-Lazare, au Québec, depuis 1986. Charges complètes et partielles, location de wagons, et une seule équipe responsable, de la soumission au connaissement signé."'),
('<link rel="alternate" hreflang="en-CA" href="./">','<link rel="alternate" hreflang="en-CA" href="../">'),
('<link rel="alternate" hreflang="fr-CA" href="fr/">','<link rel="alternate" hreflang="fr-CA" href="./">'),
('content="Que-Canus Inc. · Skip the Que. Keep Moving."','content="Que-Canus inc. · Skip the Que. Keep Moving."'),
('content="General freight trucking and railcar rental out of Saint-Lazare, Québec, since 1986."','content="Camionnage de marchandises générales et location de wagons à partir de Saint-Lazare, au Québec, depuis 1986."'),
('content="assets/og-image.jpg"','content="../assets/og-image.jpg"'),
('<meta property="og:locale" content="en_CA">\n  <meta property="og:locale:alternate" content="fr_CA">','<meta property="og:locale" content="fr_CA">\n  <meta property="og:locale:alternate" content="en_CA">'),
('href="assets/favicon.svg"','href="../assets/favicon.svg"'),
('href="assets/logo-base.webp"','href="../assets/logo-base.webp"'),
('href="styles.css"','href="../styles.css"'),
('src="main.js"','src="../main.js"'),
('"name": "Que-Canus Inc."','"name": "Que-Canus inc."'),
('Skip to content','Aller au contenu'),
('aria-label="Que-Canus Inc., back to top"','aria-label="Que-Canus inc., retour en haut"'),
('src="assets/','src="../assets/'),
('aria-label="Open menu"','aria-label="Ouvrir le menu"'),
('aria-label="Primary"','aria-label="Principale"'),
('href="#process">Process</a>','href="#process">Processus</a>'),
('href="#approach">Approach</a>','href="#approach">Approche</a>'),
('href="#company">Company</a>','href="#company">Entreprise</a>'),
('<a class="lang" href="fr/" hreflang="fr-CA" lang="fr-CA" aria-label="Version française">FR</a>','<a class="lang" href="../" hreflang="en-CA" lang="en-CA" aria-label="English version">EN</a>'),
('<a class="btn" href="#quote">Request a quote <svg','<a class="btn" href="#quote">Demander une soumission <svg'),
('aria-label="Que-Canus Inc."','aria-label="Que-Canus inc."'),
('Que-Canus Inc. has hauled general freight out of Saint-Lazare for four decades. One accountable team handles your pricing, dispatch and delivery, from the first call to the signed bill of lading.',"Depuis quarante ans, Que-Canus inc. transporte des marchandises générales à partir de Saint-Lazare. Une seule équipe responsable s'occupe de vos prix, de la répartition et de la livraison, du premier appel jusqu'au connaissement signé."),
('            Request a quote\n','            Demander une soumission\n'),
('What we move, and how.','Ce que nous transportons, et comment.'),
('Registered in Québec for general freight trucking (camionnage de marchandises ordinaires), with railcar rental for shippers who move volume by rail.','Immatriculée au Québec pour le camionnage de marchandises ordinaires, avec location de wagons pour les expéditeurs qui transportent de gros volumes par rail.'),
('<h3>General freight trucking</h3>','<h3>Camionnage de marchandises générales</h3>'),
('Full and partial loads of palletized, crated and boxed goods. Pickup from your dock, delivered to theirs, with one dispatcher following the load start to finish.','Charges complètes et partielles de marchandises sur palettes, en caisses ou en boîtes. Cueillette à votre quai, livraison au leur, avec un seul répartiteur qui suit le chargement du début à la fin.'),
('aria-label="Includes"','aria-label="Comprend"'),
('<li class="tag">Full load</li><li class="tag">Partial load</li><li class="tag">Regional</li>','<li class="tag">Charge complète</li><li class="tag">Charge partielle</li><li class="tag">Régional</li>'),
('<h3>Railcar rental</h3>','<h3>Location de wagons</h3>'),
('Railcars available for shippers moving volume by rail. We help you match the car to the commodity and the schedule.',"Wagons disponibles pour les expéditeurs qui transportent de gros volumes par rail. Nous vous aidons à choisir le wagon selon la marchandise et l'horaire."),
('<li class="tag">Volume freight</li>','<li class="tag">Gros volumes</li>'),
('<h3>Pricing &amp; load planning</h3>','<h3>Tarification et planification</h3>'),
('Clear, all-in pricing before the truck rolls. We plan the lane, the equipment and the timing around your receiving windows.',"Un prix clair et tout compris avant le départ du camion. Nous planifions le trajet, l'équipement et l'horaire en fonction de vos plages de réception."),
('<li class="tag">Quotes</li><li class="tag">Scheduling</li>','<li class="tag">Soumissions</li><li class="tag">Horaires</li>'),
('From first call to signed bill of lading.','Du premier appel au connaissement signé.'),
('Four steps, one team. The person who quotes your load is never far from the person moving it.','Quatre étapes, une seule équipe. La personne qui établit votre prix n’est jamais loin de celle qui transporte votre chargement.'),
('Step 0','Étape 0'),
('<h3>Send the lane</h3>','<h3>Envoyez le trajet</h3>'),
('Pickup, delivery, freight and timing. By phone or through the quote form.','Cueillette, livraison, marchandise et échéance. Par téléphone ou avec le formulaire de soumission.'),
('<h3>Price &amp; plan</h3>','<h3>Prix et planification</h3>'),
('An all-in price before the truck rolls, with equipment and timing set around your receiving windows.',"Un prix tout compris avant le départ, avec l'équipement et l'horaire établis selon vos plages de réception."),
('<h3>Pickup</h3>','<h3>Cueillette</h3>'),
('Loaded at your dock. One dispatcher follows the load from here on.','Chargement à votre quai. Un seul répartiteur suit le chargement à partir de là.'),
('<h3>Delivered &amp; signed</h3>','<h3>Livré et signé</h3>'),
('Delivered to their dock and closed out with the signed bill of lading.','Livraison à leur quai, conclue par le connaissement signé.'),
('<span>Years on the road</span>','<span>Ans sur la route</span>'),
('A family-scale carrier with forty years of road behind it.','Un transporteur à échelle humaine, fort de quarante ans sur la route.'),
('<h3>You deal with the owner</h3>','<h3>Vous traitez avec le propriétaire</h3>'),
('Operations, pricing and sales are overseen directly by our managing shareholder. Decisions get made on the first call.','Les opérations, la tarification et les ventes sont supervisées directement par notre actionnaire directeur. Les décisions se prennent dès le premier appel.'),
('<h3>Rooted in Québec</h3>','<h3>Enracinés au Québec</h3>'),
('Based in Saint-Lazare since 1986, between Montréal, the Ottawa Valley and the Ontario border.',"Établis à Saint-Lazare depuis 1986, entre Montréal, la vallée de l'Outaouais et la frontière ontarienne."),
('<h3>Straight answers</h3>','<h3>Des réponses franches</h3>'),
('A quoted price you can plan around, and a real person to call when you need to know where your freight is.','Un prix soumis sur lequel vous pouvez compter, et une vraie personne à appeler quand vous voulez savoir où se trouve votre marchandise.'),
('Owner-led since day one.','Dirigée par son propriétaire depuis le premier jour.'),
("Que-Canus Inc. was incorporated on June 27, 1986 and has operated from Saint-Lazare, on Montréal's west island corridor, ever since. When you call, you reach the people who price, dispatch and answer for your freight.",'Que-Canus inc. a été constituée le 27 juin 1986 et exerce ses activités à Saint-Lazare, dans le corridor ouest de Montréal, depuis ce temps. Quand vous appelez, vous parlez directement aux personnes qui établissent le prix, répartissent et répondent de votre marchandise.'),
('<dt>Incorporated</dt><dd>June 27, 1986 · Québec</dd>','<dt>Constitution</dt><dd>27 juin 1986 · Québec</dd>'),
('<dt>Activity</dt><dd>General freight trucking · Railcar rental</dd>','<dt>Activités</dt><dd>Camionnage de marchandises générales · Location de wagons</dd>'),
('<dt>Head office</dt>','<dt>Siège social</dt>'),
('<dt>Second office</dt>','<dt>Second bureau</dt>'),
('Tell us about the load.','Parlez-nous de votre chargement.'),
('Send the lane and the freight details. We reply with a price by the next business day. For same-day moves, email us directly.',"Envoyez-nous le trajet et les détails de la marchandise. Nous vous répondons avec un prix d'ici le jour ouvrable suivant. Pour un transport le jour même, écrivez-nous directement."),
('>Pickup city<','>Ville de cueillette<'),
('>Delivery city<','>Ville de livraison<'),
('<option>General freight – full load</option>','<option>Marchandises générales – charge complète</option>'),
('<option>General freight – partial load</option>','<option>Marchandises générales – charge partielle</option>'),
('<option>Railcar rental</option>','<option>Location de wagons</option>'),
('<option>Not sure yet</option>','<option>Je ne sais pas encore</option>'),
('Pickup date <span','Date de cueillette <span'),
('(optional)','(facultatif)'),
('Weight / pallets <span','Poids / palettes <span'),
('placeholder="e.g. 12 pallets, 9,000 kg"','placeholder="p. ex. 12 palettes, 9 000 kg"'),
('Company <span class="opt">','Entreprise <span class="opt">'),
('>Your name<','>Votre nom<'),
('>Email or phone<','>Courriel ou téléphone<'),
('Notes <span','Remarques <span'),
('placeholder="Dock hours, tailgate, special handling…"','placeholder="Heures du quai, hayon, manutention particulière…"'),
('                Send request\n','                Envoyer la demande\n'),
('Reply by the next business day.','Réponse d’ici le jour ouvrable suivant.'),
("Thank you. We'll be in touch by the next business day.",'Merci. Nous vous répondrons d’ici le jour ouvrable suivant.'),
('>Send another<','>Envoyer une autre demande<'),
('(opens in a new tab)','(s’ouvre dans un nouvel onglet)'),
('© 2026 Que-Canus Inc. · Incorporated in Québec, June 27, 1986','© 2026 Que-Canus inc. · Constituée au Québec le 27 juin 1986'),
('Web design by <span','Conception web par <span'),
('General freight trucking and railcar rental, out of <span class="nowrap">Saint-Lazare, Québec</span> since 1986.','Camionnage de marchandises générales et location de wagons, à partir de <span class="nowrap">Saint-Lazare</span>, au Québec, depuis 1986.'),
('<li><a href="#services">General freight trucking</a></li>','<li><a href="#services">Camionnage de marchandises générales</a></li>'),
('<li><a href="#services">Railcar rental</a></li>','<li><a href="#services">Location de wagons</a></li>'),
('<li><a href="#services">Pricing &amp; load planning</a></li>','<li><a href="#services">Tarification et planification</a></li>'),
('id="footer-company">Company<','id="footer-company">Entreprise<'),
('<li><a href="#company">About</a></li>','<li><a href="#company">À propos</a></li>'),
('<li><a href="#approach">Our approach</a></li>','<li><a href="#approach">Notre approche</a></li>'),
('<li><a href="#process">How it works</a></li>','<li><a href="#process">Notre processus</a></li>'),
('<span class="footer__label">Head office</span>','<span class="footer__label">Siège social</span>'),
('<span class="footer__label">Second office</span>','<span class="footer__label">Second bureau</span>'),
('<li><a href="#quote">Request a quote</a></li>','<li><a href="#quote">Demander une soumission</a></li>'),
('<a href="#top">Back to top</a>','<a href="#top">Retour en haut</a>'),
('<a href="fr/" hreflang="fr-CA" lang="fr-CA">Français</a>','<a href="../" hreflang="en-CA" lang="en-CA">English</a>'),
('>Open in Maps<span','>Ouvrir dans Maps<span'),
('aria-label="Contact and site information"','aria-label="Coordonnées et renseignements"'),
('>Cookie preferences<','>Préférences de témoins<'),
('With your consent, we use analytics cookies to see how the site is used and improve it. Essential storage that keeps the site working is always on.','Avec votre consentement, nous utilisons des témoins (cookies) d’analyse pour comprendre l’utilisation du site et l’améliorer. Le stockage essentiel au fonctionnement du site est toujours actif.'),
('id="consent-title">Cookies<','id="consent-title">Témoins (cookies)<'),
('data-consent="accept">Accept<','data-consent="accept">Accepter<'),
('data-consent="decline">Decline<','data-consent="decline">Refuser<'),
('>Transport Logistics &amp; Transportation Solutions<','>Logistique et solutions de transport<'),
('<li><a href="#team">Our team</a></li>','<li><a href="#team">Notre équipe</a></li>'),
('"jobTitle": "Owner"','"jobTitle": "Propriétaire"'),
]
missing=[]
for en,fr in pairs:
    if en not in s: missing.append(en[:60]); continue
    s=s.replace(en,fr)
print('pairs no longer in EN:',missing)
open('fr/index.html','w').write(s)
s_check=re.sub(r'<!-- team:start[\s\S]*?<!-- team:end -->','',s)
left=[l for l in re.findall(r'>([^<>]{4,})<',s_check) if re.search(r'\b(the|and|your|with|our|we|Request)\b',l)]
print('possible untranslated:',left)
