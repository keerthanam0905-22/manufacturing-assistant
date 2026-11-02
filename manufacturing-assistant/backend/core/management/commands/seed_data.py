import os
from pathlib import Path
from django.core.management.base import BaseCommand
from django.contrib.auth import get_user_model
from rest_framework.authtoken.models import Token
from core.models import Machine, Manual, ActivityLog, UserProfile

User = get_user_model()


class Command(BaseCommand):
    help = "Seed database with hackathon machines, official manuals, demo users, and tokens."

    def handle(self, *args, **options):
        self.stdout.write("Seeding hackathon data...")

        # 1. Create standard role accounts
        users_data = [
            {
                "username": "admin",
                "email": "admin@example.com",
                "password": "password",
                "role": "admin",
                "first_name": "System",
                "last_name": "Administrator",
                "is_staff": True,
                "is_superuser": True,
            },
            {
                "username": "engineer",
                "email": "engineer@example.com",
                "password": "password",
                "role": "engineer",
                "first_name": "Field",
                "last_name": "Engineer",
                "is_staff": False,
                "is_superuser": False,
            },
            {
                "username": "supervisor",
                "email": "supervisor@example.com",
                "password": "password",
                "role": "supervisor",
                "first_name": "Floor",
                "last_name": "Supervisor",
                "is_staff": False,
                "is_superuser": False,
            },
        ]

        for udata in users_data:
            user, created = User.objects.get_or_create(
                email=udata["email"],
                defaults={
                    "username": udata["username"],
                    "role": udata["role"],
                    "first_name": udata["first_name"],
                    "last_name": udata["last_name"],
                    "is_staff": udata["is_staff"],
                    "is_superuser": udata["is_superuser"],
                    "is_active": True,
                }
            )
            user.set_password(udata["password"])
            user.role = udata["role"]
            user.is_active = True
            user.save()

            token, _ = Token.objects.get_or_create(user=user)
            UserProfile.objects.get_or_create(
                user=user,
                defaults={"role": udata["role"], "department": "Manufacturing Ops"}
            )
            self.stdout.write(f"User {user.email} [{user.role}] ready with Token: {token.key}")

        # 2. Seed Machines
        machines_data = [
            {
                "id": "M-HP200",
                "name": "HP-200 Industrial Hydraulic Press",
                "model": "HP-200",
                "manufacturer": "Industrial Heavy Machining Corp",
                "department": "Press & Stamping Bay 2",
                "serial_number": "HP200-2024-8891",
                "status": "operational",
            },
            {
                "id": "M-AC90",
                "name": "AC-90 Industrial Air Compressor System",
                "model": "AC-90",
                "manufacturer": "AeroCompress Systems",
                "department": "Pneumatics Utility Plant",
                "serial_number": "AC90-2023-4120",
                "status": "operational",
            },
            {
                "id": "CNC-500",
                "name": "CNC Milling Machine 5-Axis (CNC-500-HD)",
                "model": "CNC-500-HD",
                "manufacturer": "Haas Machining Systems",
                "department": "Precision Machining Center",
                "serial_number": "CNC500-9942",
                "status": "operational",
            },
            {
                "id": "HMP-250",
                "name": "Hydraulic Injection Molding Press (HMP-250-V)",
                "model": "HMP-250-V",
                "manufacturer": "Cincinnati Milacron",
                "department": "Molding Bay 4",
                "serial_number": "HMP250-1044",
                "status": "operational",
            },
            {
                "id": "IRB-6700",
                "name": "Industrial Robotic Arm 6-Axis (IRB-6700-200)",
                "model": "IRB-6700-200",
                "manufacturer": "ABB Robotics",
                "department": "Automated Assembly Cell 1",
                "serial_number": "IRB6700-0082",
                "status": "operational",
            },
            {
                "id": "ACS-100",
                "name": "Automated Conveyor Sorting System (ACS-100-PRO)",
                "model": "ACS-100-PRO",
                "manufacturer": "Dorner Conveyor Systems",
                "department": "Packaging & Dispatch Bay",
                "serial_number": "ACS100-7731",
                "status": "operational",
            },
        ]

        for mdata in machines_data:
            machine, created = Machine.objects.update_or_create(
                id=mdata["id"],
                defaults=mdata
            )
            self.stdout.write(f"Machine {machine.id} ({machine.name}) verified.")

        # 3. Seed Manuals for M-HP200 and M-AC90
        manuals_data = [
            {
                "name": "HP-200 Operations Manual",
                "model": "HP-200",
                "manufacturer": "Industrial Heavy Machining Corp",
                "revision": "1.0",
                "category": "Operator Manual",
                "description": "Operating overview, limits, alarms, and operating procedures.",
                "machine_id": "M-HP200",
                "page_count": 14,
                "chunk_count": 15,
                "processing_status": "indexed",
                "processing_stage": "Indexed in Qdrant",
                "file": "manuals/HP200_Operations_Rev1_0.pdf",
            },
            {
                "name": "HP-200 Maintenance Manual",
                "model": "HP-200",
                "manufacturer": "Industrial Heavy Machining Corp",
                "revision": "1.0",
                "category": "Maintenance Manual",
                "description": "Inspection schedule, filter replacement, and maintenance troubleshooting.",
                "machine_id": "M-HP200",
                "page_count": 12,
                "chunk_count": 10,
                "processing_status": "indexed",
                "processing_stage": "Indexed in Qdrant",
                "file": "manuals/HP200_Maintenance_Rev1_0.pdf",
            },
            {
                "name": "AC-90 Operations & Maintenance Manual",
                "model": "AC-90",
                "manufacturer": "AeroCompress Systems",
                "revision": "1.0",
                "category": "Operator & Maintenance Manual",
                "description": "Operating overview, limits, alarms, maintenance schedule, and escalation.",
                "machine_id": "M-AC90",
                "page_count": 16,
                "chunk_count": 12,
                "processing_status": "indexed",
                "processing_stage": "Indexed in Qdrant",
                "file": "manuals/AC90_Operations_Maintenance_Rev1_0.pdf",
            },
        ]

        for mandata in manuals_data:
            m_id = mandata.pop("machine_id")
            machine = Machine.objects.filter(id=m_id).first()
            manual, created = Manual.objects.update_or_create(
                name=mandata["name"],
                defaults={**mandata, "machine": machine}
            )
            self.stdout.write(f"Manual {manual.name} for {m_id} verified.")

        # 4. Activity Logs
        if not ActivityLog.objects.exists():
            ActivityLog.objects.create(
                user="admin",
                role="admin",
                activity="Registered Machines M-HP200 and M-AC90",
                related_machine="M-HP200",
                status="Success",
                details="Registered official hackathon evaluation equipment in database."
            )
            ActivityLog.objects.create(
                user="admin",
                role="admin",
                activity="Indexed Official Manuals in Qdrant",
                related_machine="M-HP200",
                related_manual="HP200_Operations_Rev1_0.pdf",
                status="Success",
                details="Extracted structure-aware chunks, generated 768-dim embeddings, indexed in machine_manuals."
            )

        self.stdout.write(self.style.SUCCESS("Database seeding completed successfully!"))
