package ma.ensak.smartcampus.room.config;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

import ma.ensak.smartcampus.room.room.Equipment;
import ma.ensak.smartcampus.room.room.Room;
import ma.ensak.smartcampus.room.room.RoomRepository;
import ma.ensak.smartcampus.room.room.RoomType;

@SpringBootTest(properties = {
        "smartcampus.seed-demo-data=true",
        "spring.datasource.url=jdbc:h2:mem:room_demo;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1"
})
class DemoRoomsTest {

    @Autowired
    private RoomRepository rooms;

    @Test
    void sallesDeDemonstrationCreees() {
        assertThat(rooms.count()).isEqualTo(12);

        Room labo = rooms.findByCode("A-204").orElseThrow();
        assertThat(labo.getType()).isEqualTo(RoomType.LABO);
        assertThat(labo.getCapacity()).isEqualTo(30);
        assertThat(labo.getEquipment()).containsExactlyInAnyOrder(Equipment.ORDINATEURS, Equipment.PROJECTEUR);
        assertThat(rooms.findByCode("AMPHI-1").orElseThrow().getBuilding()).isEqualTo("AMPHI");
    }
}
