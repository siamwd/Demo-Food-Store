"""python manage.py seed  -> demo data: branches, menu, staff, riders, coupons, banners and past orders."""
import random
from datetime import time, timedelta
from decimal import Decimal

from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone

from accounts.models import Address, User
from branches.models import Branch
from catalog.models import BranchMenu, Category, FoodItem
from cms.models import Banner, Page, SiteSetting
from delivery.models import RiderEarning, RiderProfile
from orders.models import Order, OrderEvent, OrderItem
from promotions.models import Coupon, DeliveryRule
from reviews.models import Review

BRANCHES = [
    ("Gulshan", "gulshan", "House 12, Road 45, Gulshan 2", 23.7925, 90.4078, time(10), time(23, 30)),
    ("Dhanmondi", "dhanmondi", "Road 27, Dhanmondi", 23.7465, 90.3760, time(10), time(23, 30)),
    ("Uttara", "uttara", "Sector 7, Uttara", 23.8759, 90.3795, time(11), time(23)),
    ("Mirpur", "mirpur", "Mirpur 10 Circle", 23.8069, 90.3687, time(11), time(22, 30)),
]
CATEGORIES = [("Biryani & kebab", "#FFE0CC"), ("Burgers", "#FFE8B8"), ("Pizza & pasta", "#FFD6D6"), ("Bangla", "#E3F1DA"),
              ("Chinese", "#F7DCC5"), ("Cafe", "#DDEBF7"), ("Desserts", "#F3D9EC"), ("Healthy", "#E0F2EC"),
              ("Street food", "#FCE6C9"), ("Grill & shawarma", "#E8E2F6")]
CATEGORY_IMAGE_FILES = [
    "biryani-kebab.jpg", "burgers.jpg", "pizza-pasta.jpg", "bangla.jpg", "chinese.jpg",
    "cafe.jpg", "desserts.jpg", "healthy.jpg", "street-food.jpg", "grill-shawarma.jpg",
]
SIZE = [{"name": "Regular", "price": 0}, {"name": "Large", "price": 120}]
FOODS = [
    ("Mutton Kacchi Biryani", 0, 420, 560, "offer", "Slow-cooked basmati, tender mutton, aloo and borhani on the side.", "#F7D3C4", SIZE),
    ("Chicken Kacchi", 0, 320, None, "", "Fragrant rice layered with marinated chicken and fried onion.", "#FFE0B8", SIZE),
    ("Chicken Reshmi Kebab", 0, 280, None, "bestseller", "Creamy, charcoal-grilled, 4 pieces with mint chutney.", "#F4C9B5", []),
    ("Beef Tehari", 3, 260, None, "", "Mustard-oil tehari with green chilli, served with salad.", "#F2D6B3", SIZE),
    ("Morog Polao", 3, 350, None, "", "Old Dhaka style chicken polao with egg and salad.", "#F7D3C4", []),
    ("Khichuri with Beef", 3, 240, None, "new", "Rainy-day bhuna khichuri with spicy beef.", "#F2D6B3", []),
    ("Beef Kala Bhuna & Rice", 3, 340, None, "", "Chattogram-style dark beef curry with plain rice.", "#E8CDB9", []),
    ("Prawn Malai Curry", 3, 520, None, "", "Golda prawns in coconut milk gravy with rice.", "#FFE0CC", []),
    ("Classic Smash Burger", 1, 350, None, "free_delivery", "Double-smashed beef patty, cheddar, pickles, house sauce.", "#FFE3B0", []),
    ("Double Cheese Burger", 1, 420, None, "", "Two patties, double cheese, caramelised onion.", "#FFE8B8", []),
    ("Spicy Crispy Chicken Burger", 1, 330, 380, "offer", "Buttermilk fried chicken, jalapeño mayo, slaw.", "#FFE3B0", []),
    ("Margherita Pizza 12\"", 2, 890, None, "", "San Marzano tomato, mozzarella, basil.", "#FAD0D0", [{"name": "Extra cheese", "price": 90}]),
    ("Pepperoni Pizza 12\"", 2, 990, 1240, "offer", "Beef pepperoni, mozzarella, oregano.", "#FAD0D0", [{"name": "Extra cheese", "price": 90}]),
    ("Pasta Alfredo", 2, 450, None, "", "Creamy parmesan sauce with grilled chicken.", "#F7E9D2", []),
    ("Chicken Chowmein", 4, 280, None, "", "Wok-tossed noodles with chicken and vegetables.", "#F7DCC5", []),
    ("Thai Soup (bowl)", 4, 260, None, "", "Hot and sour soup with prawn and chicken.", "#F7DCC5", []),
    ("Egg Fried Rice", 4, 220, None, "", "Classic fried rice with egg and spring onion.", "#FFF0C2", []),
    ("Iced Caramel Latte", 5, 260, None, "", "Double shot espresso, caramel, cold milk.", "#DDEBF7", []),
    ("Cold Coffee", 5, 190, None, "", "Blended coffee with ice cream.", "#DDEBF7", []),
    ("Club Sandwich", 5, 290, None, "", "Chicken, egg, cheese and veg, triple-decker.", "#FFE8B8", []),
    ("Mango Cheesecake", 6, 320, None, "new", "Baked cheesecake topped with Rajshahi mango.", "#F3D9EC", []),
    ("Chocolate Lava Cake", 6, 210, None, "bestseller", "Warm molten centre, served with ice cream.", "#E9D3C8", []),
    ("Firni", 6, 90, None, "", "Chilled rice pudding with cardamom and pistachio.", "#F7E9D2", []),
    ("Falooda", 6, 180, None, "bogo", "Rose milk, vermicelli, basil seeds and kulfi.", "#F3D9EC", []),
    ("Rasmalai (4 pcs)", 6, 160, None, "", "Soft cheese dumplings in saffron milk.", "#F3D9EC", []),
    ("Chicken Caesar Bowl", 7, 380, None, "bogo", "Grilled chicken, romaine, parmesan, croutons.", "#DCEFD3", []),
    ("Quinoa Power Salad", 7, 420, None, "", "Quinoa, chickpeas, avocado, lemon dressing.", "#E0F2EC", []),
    ("Fuchka (12 pcs)", 8, 120, None, "", "Crisp shells, spiced potato, tamarind water.", "#FCE6C9", []),
    ("Chotpoti", 8, 100, None, "", "Yellow peas, egg, onion, tamarind and chilli.", "#FCE6C9", []),
    ("Chicken Shawarma", 9, 220, 275, "offer", "Garlic toum, pickles, fries inside.", "#E8E2F6", []),
    ("Grilled Chicken Platter", 9, 480, None, "free_delivery", "Half grilled chicken, rice, hummus, salad.", "#E3F1DA", []),
    ("Borhani (500 ml)", 0, 70, None, "", "Spiced yoghurt drink, the classic kacchi partner.", "#E6EFD9", []),
]
FOOD_IMAGE_FILES = {
    "Mutton Kacchi Biryani": "mutton-kacchi-biryani.jpg",
    "Chicken Kacchi": "chicken-kacchi.jpg",
    "Chicken Reshmi Kebab": "chicken-reshmi-kebab.jpg",
    "Beef Tehari": "beef-tehari.jpg",
    "Morog Polao": "morog-polao.jpg",
    "Khichuri with Beef": "khichuri-beef.jpg",
    "Beef Kala Bhuna & Rice": "beef-kala-bhuna.jpg",
    "Prawn Malai Curry": "prawn-malai-curry.jpg",
    "Classic Smash Burger": "classic-smash-burger.jpg",
    "Double Cheese Burger": "double-cheese-burger.jpg",
    "Spicy Crispy Chicken Burger": "spicy-crispy-chicken-burger.jpg",
    "Margherita Pizza 12\"": "margherita-pizza.jpg",
    "Pepperoni Pizza 12\"": "pepperoni-pizza.jpg",
    "Pasta Alfredo": "pasta-alfredo.jpg",
    "Chicken Chowmein": "chicken-chowmein.jpg",
    "Thai Soup (bowl)": "thai-soup.jpg",
    "Egg Fried Rice": "egg-fried-rice.jpg",
    "Iced Caramel Latte": "iced-caramel-latte.jpg",
    "Cold Coffee": "cold-coffee.jpg",
    "Club Sandwich": "club-sandwich.jpg",
    "Mango Cheesecake": "mango-cheesecake.jpg",
    "Chocolate Lava Cake": "chocolate-lava-cake.jpg",
    "Firni": "firni.jpg",
    "Falooda": "falooda.jpg",
    "Rasmalai (4 pcs)": "rasmalai.jpg",
    "Chicken Caesar Bowl": "chicken-caesar-bowl.jpg",
    "Quinoa Power Salad": "quinoa-power-salad.jpg",
    "Fuchka (12 pcs)": "fuchka.jpg",
    "Chotpoti": "chotpoti.jpg",
    "Chicken Shawarma": "chicken-shawarma.jpg",
    "Grilled Chicken Platter": "grilled-chicken-platter.jpg",
    "Borhani (500 ml)": "borhani.jpg",
}


class Command(BaseCommand):
    help = "Load demo data"

    def add_arguments(self, parser):
        parser.add_argument("--orders", type=int, default=80)

    @transaction.atomic
    def handle(self, *args, **opts):
        random.seed(7)
        s = SiteSetting.get()
        s.site_name = "Demo Store"
        s.tagline_bn = "ক্ষুধা লাগলেই — ডেমো স্টোর।"
        s.hotline, s.support_email, s.office_address = "09600-000000", "support@demo-store.example", "Gulshan 2, Dhaka 1212"
        s.free_delivery_over = Decimal("1500")
        s.save()

        admin = self._user("admin@bhoj.test", "Admin@12345", "Site", "Admin", "admin", superuser=True)
        customer = self._user("customer@bhoj.test", "Customer@123", "Rahim", "Uddin", "customer")
        if not customer.addresses.exists():
            Address.objects.create(user=customer, label="Home", line="House 12, Road 45, Gulshan 2, Dhaka 1212", area="Gulshan",
                                   apartment="Flat 5B", phone="01711000000", lat=Decimal("23.7937"), lng=Decimal("90.4140"), is_default=True)

        branches = []
        for name, slug, addr, lat, lng, op, cl in BRANCHES:
            mgr = self._user(f"{slug}@bhoj.test", "Manager@123", name, "Manager", "branch_manager")
            b, _ = Branch.objects.update_or_create(slug=slug, defaults=dict(
                name=f"{name} branch", address=addr, area=name, phone="01700000000", lat=Decimal(str(lat)), lng=Decimal(str(lng)),
                opens_at=op, closes_at=cl, manager=mgr, delivery_radius_km=Decimal("7"),
                image=f"branches/{slug}.jpg"))
            branches.append(b)

        riders = []
        for i, b in enumerate(branches * 2):
            u = self._user(f"rider{i + 1}@bhoj.test", "Rider@123", f"Rider{i + 1}", "Khan", "rider")
            RiderProfile.objects.update_or_create(user=u, defaults=dict(
                home_branch=b, plate_number=f"Dhaka Metro-HA {10 + i}-{4000 + i}", is_online=i < 4,
                lat=b.lat + Decimal("0.002"), lng=b.lng - Decimal("0.002"), last_seen=timezone.now()))
            riders.append(u)

        cats = []
        for i, (n, c) in enumerate(CATEGORIES):
            cat, _ = Category.objects.update_or_create(
                name=n,
                defaults={"color": c, "sort_order": i, "image": f"categories/{CATEGORY_IMAGE_FILES[i]}"},
            )
            cats.append(cat)
        foods = []
        for n, ci, price, old, tag, desc, color, fopts in FOODS:
            image = f"foods/{FOOD_IMAGE_FILES[n]}" if n in FOOD_IMAGE_FILES else None
            f, _ = FoodItem.objects.update_or_create(name=n, defaults=dict(
                category=cats[ci], price=Decimal(price), old_price=Decimal(old) if old else None, tag=tag, description=desc,
                color=color, options=fopts, image=image, prep_minutes=random.choice([10, 15, 20]),
                rating_avg=Decimal(str(round(random.uniform(4.3, 4.9), 1))), rating_count=random.randint(20, 400)))
            foods.append(f)
            for b in branches:
                BranchMenu.objects.get_or_create(branch=b, food_item=f)
        BranchMenu.objects.filter(branch=branches[0], food_item__name="Beef Tehari").update(is_available=False)

        if not DeliveryRule.objects.exists():
            DeliveryRule.objects.create(min_km=0, max_km=2, base_fee=29)
            DeliveryRule.objects.create(min_km=2, max_km=5, base_fee=49)
            DeliveryRule.objects.create(min_km=5, max_km=None, base_fee=49, per_km_fee=10)
        if Coupon.objects.filter(code="BHOJ40").exists() and not Coupon.objects.filter(code="DEMO40").exists():
            Coupon.objects.filter(code="BHOJ40").update(code="DEMO40")
        Coupon.objects.update_or_create(code="DEMO40", defaults=dict(description="40% off, up to ৳150, first order", kind="percent",
                                                                     value=40, max_discount=150, min_order=300, first_order_only=True))
        Coupon.objects.update_or_create(code="FREEDEL", defaults=dict(description="Free delivery", kind="free_delivery", min_order=500, per_user_limit=5))
        Coupon.objects.update_or_create(code="SAVE100", defaults=dict(description="৳100 off orders over ৳800", kind="fixed", value=100, min_order=800, per_user_limit=3))

        banners = [
            ("40% off your first order", "NEW USER OFFER", "dark", "Use code DEMO40 · up to ৳150",
             "Order now", "/menu", 0, "banners/first-order.jpg"),
            ("Free delivery all weekend", "WEEKEND", "brand", "Code FREEDEL · orders over ৳500",
             "", "", 1, "banners/weekend.jpg"),
            ("৳100 off over ৳800", "BIG ORDERS", "amber", "Code SAVE100 · family meals sorted",
             "", "", 2, "banners/big-orders.jpg"),
        ]
        for title, eyebrow, theme, subtitle, cta_text, cta_link, sort_order, image in banners:
            Banner.objects.update_or_create(
                title=title,
                defaults={
                    "placement": "offer", "theme": theme, "eyebrow": eyebrow, "subtitle": subtitle,
                    "cta_text": cta_text, "cta_link": cta_link, "sort_order": sort_order,
                    "image": image, "is_active": True,
                },
            )
        for slug, title in [("about", "About us"), ("terms", "Terms of service"), ("privacy", "Privacy policy"), ("refund", "Refund policy")]:
            Page.objects.get_or_create(slug=slug, defaults={"title": title, "body": f"Write your {title.lower()} here from the admin dashboard → Website content."})

        if not Order.objects.exists():
            self._orders(opts["orders"], customer, branches, riders, foods)
        self.stdout.write(self.style.SUCCESS("Demo data ready. Logins: admin@bhoj.test / Admin@12345, customer@bhoj.test / Customer@123, "
                                             "gulshan@bhoj.test / Manager@123, rider1@bhoj.test / Rider@123"))

    def _user(self, email, pwd, first, last, role, superuser=False):
        u = User.objects.filter(email=email).first()
        if u:
            return u
        if superuser:
            return User.objects.create_superuser(email=email, password=pwd, first_name=first, last_name=last)
        return User.objects.create_user(email=email, password=pwd, first_name=first, last_name=last, role=role, phone="01711000000")

    def _orders(self, n, customer, branches, riders, foods):
        now = timezone.now()
        methods = ["bkash"] * 4 + ["cod"] * 3 + ["card"] * 2 + ["nagad", "rocket"]
        for i in range(n):
            b = random.choice(branches)
            created = now - timedelta(days=random.randint(0, 13), hours=random.randint(0, 10), minutes=random.randint(0, 59))
            picks = random.sample(foods, random.randint(1, 3))
            lines = [(f, random.randint(1, 2)) for f in picks]
            sub = sum(f.price * q for f, q in lines)
            fee = Decimal(random.choice([29, 49]))
            m = random.choice(methods)
            rider = random.choice(riders)
            o = Order.objects.create(customer=customer, branch=b, rider=rider, status="delivered", payment_method=m, payment_status="paid",
                                     contact_name="Rahim Uddin", contact_phone="01711000000", address_line="House 12, Road 45, Gulshan 2",
                                     lat=Decimal("23.7937"), lng=Decimal("90.4140"), distance_km=Decimal("2.1"), subtotal=sub,
                                     delivery_fee=fee, platform_fee=5, total=sub + fee + 5)
            mins = random.randint(24, 42)
            Order.objects.filter(pk=o.pk).update(created_at=created, accepted_at=created + timedelta(minutes=1),
                                                 ready_at=created + timedelta(minutes=15), picked_up_at=created + timedelta(minutes=18),
                                                 delivered_at=created + timedelta(minutes=mins))
            for f, q in lines:
                OrderItem.objects.create(order=o, food_item=f, name=f.name, unit_price=f.price, qty=q)
            OrderEvent.objects.create(order=o, status="delivered")
            RiderEarning.objects.create(rider=rider, order=o, amount=Decimal("66"), cash_collected=o.total if m == "cod" else 0)
            if i % 4 == 0:
                Review.objects.create(order=o, customer=customer, branch=b, rating=random.choice([4, 5, 5]), rider_rating=5,
                                      comment=random.choice(["Food arrived hot and the rider was polite.", "Kacchi was perfect, generous portion.",
                                                             "Fast delivery, tracking was accurate.", "Great taste, will order again."]))
