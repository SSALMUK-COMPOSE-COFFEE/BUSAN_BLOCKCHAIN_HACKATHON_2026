import argparse
import datetime
import io
import os
import sys
import urllib.request
import zipfile
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

FONT_DIR = Path(os.environ.get("DEMO_FONT_DIR") or Path(__file__).parent / "font")
FONT_RELEASE = "https://github.com/orioncactus/pretendard/releases/download/v1.3.9/Pretendard-1.3.9.zip"
FONT_MEMBERS = {
    "public/static/Pretendard-Regular.otf": "Pretendard-Regular.otf",
    "public/static/Pretendard-Bold.otf": "Pretendard-Bold.otf",
}


def ensure_font() -> tuple[str, str]:
    FONT_DIR.mkdir(parents=True, exist_ok=True)
    missing = [d for d in FONT_MEMBERS.values() if not (FONT_DIR / d).exists()]
    if missing:
        print(f"Pretendard 내려받는 중… ({', '.join(missing)})", file=sys.stderr)
        with urllib.request.urlopen(FONT_RELEASE, timeout=180) as response:
            archive = zipfile.ZipFile(io.BytesIO(response.read()))
        for member, name in FONT_MEMBERS.items():
            (FONT_DIR / name).write_bytes(archive.read(member))
    return str(FONT_DIR / "Pretendard-Regular.otf"), str(FONT_DIR / "Pretendard-Bold.otf")


PAGE = (1240, 1754)
LEFT = 80
RIGHT = 1160
MID = 640
COLUMN = MID - LEFT - 40
NOTICE = "Demo document for a hackathon prototype. All parties, vessels and numbers are fictitious."


def fonts(regular: str, bold: str) -> dict:
    return {
        "h1": ImageFont.truetype(bold, 50),
        "h2": ImageFont.truetype(bold, 26),
        "label": ImageFont.truetype(bold, 22),
        "body": ImageFont.truetype(regular, 25),
        "small": ImageFont.truetype(regular, 22),
    }


def page(title: str, number: str, f: dict) -> tuple[Image.Image, ImageDraw.ImageDraw]:
    image = Image.new("RGB", PAGE, "white")
    draw = ImageDraw.Draw(image)
    draw.text((LEFT, 60), title, font=f["h1"], fill="black")
    draw.text((LEFT, 132), number, font=f["h2"], fill="black")
    draw.line((LEFT, 184, RIGHT, 184), fill="black", width=3)
    draw.text((LEFT, 1660), NOTICE, font=f["small"], fill="#555")
    return image, draw


def wrap(draw: ImageDraw.ImageDraw, font: ImageFont.FreeTypeFont, text: str, width: int) -> list[str]:
    lines = [""]
    for word in text.split(" "):
        candidate = f"{lines[-1]} {word}".strip()
        if lines[-1] and draw.textlength(candidate, font=font) > width:
            lines.append(word)
        else:
            lines[-1] = candidate
    return lines


def block(
    draw: ImageDraw.ImageDraw, f: dict, x: int, y: int, label: str, lines: list[str], width: int | None = None
) -> int:
    width = width or RIGHT - x
    draw.text((x, y), label, font=f["label"], fill="#555")
    y += 34
    for line in lines:
        for part in wrap(draw, f["body"], line, width):
            draw.text((x, y), part, font=f["body"], fill="black")
            y += 36
    return y + 18


def table(draw: ImageDraw.ImageDraw, f: dict, y: int, columns: list[tuple[int, str]], row: list[str]) -> int:
    draw.line((LEFT, y, RIGHT, y), fill="#999", width=2)
    for (x, name), _ in zip(columns, row):
        draw.text((x, y + 14), name, font=f["label"], fill="black")
    draw.line((LEFT, y + 58, RIGHT, y + 58), fill="#999", width=2)
    for (x, _), value in zip(columns, row):
        draw.text((x, y + 78), value, font=f["body"], fill="black")
    draw.line((LEFT, y + 136, RIGHT, y + 136), fill="#999", width=2)
    return y + 136


def invoice(args: argparse.Namespace, f: dict) -> Image.Image:
    total = args.unit_price * args.quantity
    image, draw = page("COMMERCIAL INVOICE", f"Invoice No. {args.invoice_no}", f)

    left = block(draw, f, LEFT, 212, "SELLER / EXPORTER (수출자)", [args.vendor, args.vendor_address, f"Business Reg. No. {args.biz_no}", args.contact], COLUMN)
    right = block(draw, f, MID, 212, "BUYER / CONSIGNEE (바이어)", [args.buyer, args.buyer_address])
    y = max(left, right)
    left = block(draw, f, LEFT, y, "ORDER (주문)", [args.campaign, f"Order No. {args.order_no}", f"Invoice date {args.date}"], COLUMN)
    right = block(draw, f, MID, y, "SHIPMENT", [f"Port of loading : {args.port_of_loading}", f"Port of discharge : {args.port_of_discharge}", f"Terms : {args.terms}", f"B/L No. {args.bl_no}"])
    y = max(left, right)

    y = table(draw, f, y, [(LEFT, "Description of goods"), (540, "Qty"), (760, "Unit price (USD)"), (980, "Amount (USD)")],
              [args.item, f"{args.quantity:,} {args.unit}", f"{args.unit_price:,}.00", f"{total:,}.00"])
    draw.text((LEFT, y + 16), f"HS Code {args.hs_code}  |  Country of origin : Republic of Korea", font=f["small"], fill="#555")
    draw.text((540, y + 64), "TOTAL", font=f["h2"], fill="black")
    draw.text((760, y + 64), f"USD {total:,}.00", font=f["h2"], fill="black")
    draw.line((LEFT, y + 122, RIGHT, y + 122), fill="black", width=3)

    block(draw, f, LEFT, y + 150, "PAYMENT (결제)", [
        f"Advance payment in USDC on Solana, 1 USD = 1 USDC : {total:,}.00 USDC",
        "Released from escrow to the seller wallet below after document check.",
        "Seller wallet (대금 수취 지갑) :",
        args.wallet,
    ])
    return image


def waybill(args: argparse.Namespace, f: dict) -> Image.Image:
    shipped = args.quantity if args.shipped_quantity is None else args.shipped_quantity
    image, draw = page("BILL OF LADING", f"B/L No. {args.bl_no}", f)

    left = block(draw, f, LEFT, 212, "SHIPPER (수출자)", [args.vendor, args.vendor_address], COLUMN)
    right = block(draw, f, MID, 212, "CONSIGNEE (바이어)", [args.buyer, args.buyer_address])
    y = max(left, right)
    left = block(draw, f, LEFT, y, "VESSEL / VOYAGE", [args.vessel, f"Shipped on board : {args.date}"], COLUMN)
    right = block(draw, f, MID, y, "ROUTE", [f"Port of loading : {args.port_of_loading}", f"Port of discharge : {args.port_of_discharge}"])
    y = max(left, right)
    y = block(draw, f, LEFT, y, "REFERENCE", [f"Order No. {args.order_no}   |   Commercial Invoice No. {args.invoice_no}"])

    y = table(draw, f, y, [(LEFT, "Description of goods"), (540, "Quantity shipped"), (800, "Packages"), (980, "Gross wt")],
              [args.item, f"{shipped:,} {args.unit}", args.packages, args.gross_weight])
    draw.text((LEFT, y + 16), f"HS Code {args.hs_code}  |  Freight : {args.terms}", font=f["small"], fill="#555")
    draw.line((LEFT, y + 70, RIGHT, y + 70), fill="black", width=3)

    block(draw, f, LEFT, y + 98, "CARRIER", [args.carrier, "Received in apparent good order and condition and shipped on board."])
    return image


def render(args: argparse.Namespace) -> Path:
    f = fonts(*ensure_font())
    pages = [invoice(args, f), waybill(args, f)]

    out = Path(args.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    pages[0].save(out, "PDF", resolution=150.0, save_all=True, append_images=pages[1:])
    return out


def main() -> None:
    today = datetime.date.today()
    parser = argparse.ArgumentParser(description="데모용 선적 서류(상업송장 + 운송장 합본) PDF 생성")
    parser.add_argument("out")
    parser.add_argument("--unit-price", type=int, required=True, help="단가 (USD 표기, 1 USD = 1 USDC)")
    parser.add_argument("--quantity", type=int, default=1, help="상업송장 수량")
    parser.add_argument("--shipped-quantity", type=int, help="운송장 선적 수량 (생략하면 상업송장 수량과 같다)")
    parser.add_argument("--wallet", required=True, help="상업송장에 인쇄할 수출자 대금 수취 지갑")
    parser.add_argument("--vendor", default="Dongbaek Demo Cosmetics Co., Ltd.", help="수출자")
    parser.add_argument("--vendor-address", default="00 Demo-ro, Haeundae-gu, Busan, Republic of Korea")
    parser.add_argument("--buyer", default="Saigon Demo Beauty Trading Co., Ltd.", help="바이어")
    parser.add_argument("--buyer-address", default="00 Demo Street, District 1, Ho Chi Minh City, Vietnam")
    parser.add_argument("--item", default="Hydrating Sheet Mask, 10 sheets/box")
    parser.add_argument("--unit", default="boxes")
    parser.add_argument("--hs-code", default="3304.99")
    parser.add_argument("--campaign", default="Sheet Mask Small-lot Export to Vietnam", help="주문 이름")
    parser.add_argument("--order-no", default=f"PO-DEMO-{today:%Y%m%d}-01")
    parser.add_argument("--invoice-no", default=f"CI-DEMO-{today:%Y%m%d}-01")
    parser.add_argument("--bl-no", default=f"DEMOBL{today:%Y%m%d}01")
    parser.add_argument("--biz-no", default="000-00-00000")
    parser.add_argument("--contact", default="export@dongbaek-demo.example")
    parser.add_argument("--port-of-loading", default="Busan, Korea")
    parser.add_argument("--port-of-discharge", default="Ho Chi Minh City (Cat Lai), Vietnam")
    parser.add_argument("--terms", default="FOB Busan")
    parser.add_argument("--vessel", default="MV DEMO STAR / V.001S")
    parser.add_argument("--carrier", default="Demo Ocean Line Co., Ltd.")
    parser.add_argument("--packages", default="1 pallet")
    parser.add_argument("--gross-weight", default="120 kg")
    parser.add_argument("--date", default=today.isoformat(), help="송장 발행일 겸 선적일")
    args = parser.parse_args()

    out = render(args)
    shipped = args.quantity if args.shipped_quantity is None else args.shipped_quantity
    print(f"{out}  단가={args.unit_price:,} 송장수량={args.quantity} 선적수량={shipped} 합계={args.unit_price * args.quantity:,} USD(USDC)")


if __name__ == "__main__":
    main()
